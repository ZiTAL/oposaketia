import {z} from 'zod';
import {callSchema, normalize, type Call} from '../../src/lib/catalogue';
import {OfficialClient, hash} from './http';
import {baseCall, categoryFor, clean, stableId} from './shared';

export const MAULEON_LISTING = 'https://www.mauleon-licharre.fr/blog/categories/actualites';
export const MAULEON_ACCESS_TOKENS = 'https://www.mauleon-licharre.fr/_api/v1/access-tokens';
export const MAULEON_LISTING_API = 'https://www.mauleon-licharre.fr/_api/blog-frontend-adapter-public/v2/post-feed-page';
export const MAULEON_POST_API = 'https://www.mauleon-licharre.fr/_api/blog-frontend-adapter-public/v2/post-page';
export const MAULEON_MEDIA_BASE = 'https://download-files.wixmp.com/ugd/';
const origin = 'https://www.mauleon-licharre.fr';
const blogAppId = '14bcded7-0066-7c35-14d7-466cb3f09103';
const pageSize = 50;
const maxPages = 40;

const recruitmentTitle = /\b(?:emploi|recrutement|recrute(?:nt|e|es)?|recruter|candidatures?|postes?|stages?|stagiaires?)\b/i;
const volunteer = /\bservice civique\b/i;
const otherEmployer = /\b(?:communaut[ée]\s+d[’']agglom[ée]ration\s+(?:du\s+)?pays\s+basque|\bcapb\b|office\s*64\s+de\s+l[’']habitat|ch[âa]teau\s+de\s+libarrenx)\b/i;
const municipal = /\b(?:mairie|commune|ville|municipalit[ée])\b/i;
const municipalityName = /\bmaul[ée]on(?:-licharre)?\b/i;

const tokenSchema = z.object({
  apps: z.record(z.string(), z.object({accessToken: z.string().min(1).optional()})),
});
const listingPageSchema = z.object({
  postFeedPage: z.object({
    posts: z.object({
      posts: z.array(z.object({
        id: z.string().min(1),
        title: z.string(),
        slug: z.string().min(1),
        firstPublishedDate: z.string(),
      })),
      pagingMetaData: z.object({
        total: z.number().int().nonnegative(),
        count: z.number().int().nonnegative(),
        offset: z.number().int().nonnegative(),
      }),
    }),
  }),
});
const postPageSchema = z.object({
  postPage: z.object({
    post: z.object({
      id: z.string().min(1),
      title: z.string(),
      slug: z.string().min(1),
      firstPublishedDate: z.string(),
      url: z.object({base: z.url(), path: z.string()}),
      richContent: z.object({nodes: z.array(z.unknown())}),
    }),
  }),
});

type RichFile = {title: string; url: string};

export function listingPageUrl(page: number): string {
  const url = new URL(MAULEON_LISTING_API);
  url.search = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    languageCode: 'fr',
    'categoryOptions.id': 'actualites',
    type: 'CATEGORY',
  }).toString();
  return url.href;
}

export function postPageUrl(slug: string): string {
  const url = new URL(`${MAULEON_POST_API}/${encodeURIComponent(slug)}`);
  url.search = new URLSearchParams({postId: slug, translationsName: 'main', languageCode: 'fr'}).toString();
  return url.href;
}

export function parseMauleonListingPage(value: unknown, page: number): {posts: Array<z.infer<typeof listingPageSchema>['postFeedPage']['posts']['posts'][number]>; total: number} {
  const parsed = listingPageSchema.parse(value);
  const data = parsed.postFeedPage.posts;
  const expectedOffset = (page - 1) * pageSize;
  if (data.pagingMetaData.offset !== expectedOffset) throw new Error('Mauleon listing pagination changed');
  if (new Set(data.posts.map(post => post.id)).size !== data.posts.length) throw new Error('Mauleon listing repeats a post');
  return {posts: data.posts, total: data.pagingMetaData.total};
}

function blogToken(value: unknown): string {
  const parsed = tokenSchema.parse(value);
  const token = parsed.apps[blogAppId]?.accessToken;
  if (!token) throw new Error('Mauleon Wix blog token missing');
  return token;
}

function extractContent(nodes: unknown[], files: RichFile[]): string {
  let text = '';
  for (const raw of nodes) {
    if (!raw || typeof raw !== 'object') continue;
    const node = raw as Record<string, unknown>;
    const type = typeof node.type === 'string' ? node.type : '';
    if (type === 'TEXT') {
      const textData = node.textData as Record<string, unknown> | undefined;
      if (typeof textData?.text === 'string') text += textData.text;
    } else if (type === 'FILE') {
      const fileData = node.fileData as Record<string, unknown> | undefined;
      const src = fileData?.src as Record<string, unknown> | undefined;
      const name = typeof fileData?.name === 'string' ? clean(fileData.name) : '';
      const id = typeof src?.id === 'string' ? src.id : '';
      const fileType = typeof fileData?.type === 'string' ? fileData.type.toLowerCase() : '';
      if (id && (fileType === 'pdf' || /\.pdf$/i.test(id)) && /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/.test(id)) {
        const url = `${MAULEON_MEDIA_BASE}${id}`;
        if (!files.some(file => file.url === url)) files.push({title: name || 'Document officiel', url});
      }
    }
    if (Array.isArray(node.nodes)) text += extractContent(node.nodes, files);
    if (['PARAGRAPH', 'HEADING', 'LIST_ITEM'].includes(type)) text += '\n';
  }
  return text;
}

const months: Record<string, string> = {
  janvier: '01', fevrier: '02', mars: '03', avril: '04', mai: '05', juin: '06',
  juillet: '07', aout: '08', septembre: '09', octobre: '10', novembre: '11', decembre: '12',
};
const deadlineCue = /(?:avant\s+le|au\s+plus\s+tard(?:\s+le)?|dernier\s+delai|date\s+limite|depot\s+des\s+candidatures|candidatures?\b[^.]{0,120}?(?:avant|pour|le)|(?:a\s+)?(?:envoyer|deposer|adresser)\b[^.]{0,80}?(?:avant|pour|le))/i;

export function deadlineFrom(body: string): string | null {
  const normalized = normalize(body).replace(/\s+/g, ' ');
  const matches = [...normalized.matchAll(/(\d{1,2})(?:er)?\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+(20\d{2})/gi)];
  const found = new Set<string>();
  for (const match of matches) {
    const before = normalized.slice(Math.max(0, (match.index ?? 0) - 160), match.index ?? 0);
    const after = normalized.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 40);
    if (!deadlineCue.test(before) && !/\bdernier\s+delai\b/.test(after)) continue;
    const date = `${match[3]}-${months[match[2].toLowerCase()]}-${match[1].padStart(2, '0')}`;
    const parsed = new Date(`${date}T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date) found.add(date);
  }
  return found.size === 1 ? [...found][0] : null;
}

export function parseMauleonPost(value: unknown, now: string): {call: Call; files: RichFile[]} | null {
  const {postPage: {post}} = postPageSchema.parse(value);
  const title = clean(post.title);
  if (!title || !recruitmentTitle.test(normalize(title))) return null;
  const files: RichFile[] = [];
  const body = clean(extractContent(post.richContent.nodes, files));
  const combined = `${title}\n${body}`;
  const normalized = normalize(combined);
  if (!body && !files.length) return null;
  if (volunteer.test(normalized) || otherEmployer.test(normalized)) return null;
  if (normalized.includes('emploi-territorial.fr/offre/')) return null;
  if (!municipal.test(normalized) || !municipalityName.test(normalized)) return null;
  const published = post.firstPublishedDate;
  if (!/^\d{4}-\d{2}-\d{2}T/.test(published) || Number.isNaN(Date.parse(published))) throw new Error('Invalid Mauleon publication date');
  const publishedAt = published.slice(0, 10);
  if (publishedAt > now.slice(0, 10)) return null;
  const source = new URL(post.url.path, post.url.base);
  if (source.origin !== origin || source.protocol !== 'https:' || source.username || source.password || source.port || source.search || source.hash) {
    throw new Error('Unexpected Mauleon notice URL');
  }
  const call = baseCall('mauleon-licharre', source.href, now, 'País Vasco francés');
  call.id = stableId('mauleon-licharre', post.id);
  call.title = title;
  call.organization = 'Commune de Mauléon-Licharre';
  call.location = 'Mauléon-Licharre';
  call.province = 'Zuberoa';
  call.category = categoryFor(title);
  call.places = null;
  call.deadline = deadlineFrom(body);
  call.status = call.deadline ? (call.deadline < now.slice(0, 10) ? 'Cerrada' : 'Abierta') : 'Pendiente de confirmar';
  call.educationText = 'Consulter l’annonce municipale et son document officiel pour les conditions de candidature.';
  call.requirements = [];
  call.description = 'Annonce de recrutement publiée dans les actualités du site officiel de la commune de Mauléon-Licharre. Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
  const pageHash = hash(JSON.stringify(value));
  call.documents = [{title: 'Annonce municipale', url: source.href, kind: 'guia', checkedAt: now, sha256: pageHash}];
  call.sourceHash = pageHash;
  return {call, files};
}

export async function scrapeMauleon(client: Pick<OfficialClient, 'json' | 'get'>, now: string, warn: (message: string) => void): Promise<Call[]> {
  const token = blogToken(await client.json(MAULEON_ACCESS_TOKENS));
  const listed: Array<z.infer<typeof listingPageSchema>['postFeedPage']['posts']['posts'][number]> = [];
  let total: number | null = null;
  for (let page = 1; page <= maxPages; page++) {
    const result = parseMauleonListingPage(await client.json(listingPageUrl(page), {Authorization: token}), page);
    if (total === null) total = result.total;
    else if (result.total !== total) throw new Error('Mauleon listing total changed while paging');
    if (!result.posts.length) break;
    listed.push(...result.posts);
    if (listed.length >= total || result.posts.length < pageSize) break;
    if (page === maxPages) throw new Error('Mauleon actualites listing exceeds 2000 posts');
  }
  if (listed.length !== total) throw new Error('Mauleon actualites listing is incomplete');
  if (new Set(listed.map(post => post.id)).size !== listed.length) throw new Error('Mauleon listing repeats a post');
  const calls: Call[] = [];
  for (const post of listed) {
    if (!recruitmentTitle.test(normalize(post.title))) continue;
    let parsed: ReturnType<typeof parseMauleonPost>;
    try {
      parsed = parseMauleonPost(await client.json(postPageUrl(post.slug), {Authorization: token}), now);
    } catch (error) {
      warn(`${post.slug}: ${error instanceof Error ? error.message : 'post unavailable'}`);
      continue;
    }
    if (!parsed) continue;
    const {call, files} = parsed;
    for (const file of files) {
      if (call.documents.some(doc => doc.url === file.url)) continue;
      try {
        const result = await client.get(file.url);
        if (!/pdf/i.test(result.type) || !result.body.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('Mauleon notice PDF changed');
        call.documents.push({title: file.title, url: file.url, kind: 'guia', checkedAt: now, sha256: hash(result.body)});
      } catch (error) {
        warn(`${file.url}: ${error instanceof Error ? error.message : 'PDF unavailable'}`);
      }
    }
    call.sourceHash = hash(`${call.sourceHash}:${call.documents.map(doc => `${doc.url}:${doc.sha256 ?? ''}`).join(',')}`);
    calls.push(callSchema.parse(call));
  }
  return calls;
}
