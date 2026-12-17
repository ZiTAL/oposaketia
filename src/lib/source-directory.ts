import municipalities from './municipality-index.json';

export const directoryProvinceOrder = ['Bizkaia', 'Gipuzkoa', 'Araba / Álava', 'Navarra', 'Lapurdi', 'Baja Navarra', 'Zuberoa'] as const;
export type DirectoryProvince = typeof directoryProvinceOrder[number];

function key(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const places = new Map<string, { name: string; province: DirectoryProvince } | null>();
const alternateMunicipalNames: Record<string, DirectoryProvince> = {
  munitibar: 'Bizkaia',
  'ayuntamiento de karrantza': 'Bizkaia',
  'lapoblación-meano udala': 'Navarra',
  'galarreko udala': 'Navarra',
  'otsagabiko udala': 'Navarra',
  'valle de erro': 'Navarra',
  'basaburuko udala': 'Navarra',
  'ezkabarteko udala': 'Navarra',
  'etxarri aranazko udala': 'Navarra',
  'artaxoako udala': 'Navarra',
  'agoizko udala': 'Navarra',
};
for (const municipality of municipalities) {
  if (!directoryProvinceOrder.includes(municipality.province as DirectoryProvince)) continue;
  for (const name of [municipality.name, ...municipality.aliases]) {
    for (const variant of [name, ...name.split('/')]) {
      const lookup = key(variant);
      const previous = places.get(lookup);
      if (previous && previous.name !== municipality.name) places.set(lookup, null);
      else if (!places.has(lookup)) places.set(lookup, { name: municipality.name, province: municipality.province as DirectoryProvince });
    }
  }
}

export function sourceInstitution(name: string) {
  return name.split(' · ')[0];
}

export function sourceMunicipality(name: string) {
  const institution = sourceInstitution(name);
  const alternate = alternateMunicipalNames[institution.toLowerCase()];
  if (alternate) return { name: institution, province: alternate };
  const parts = institution.split(/\s+eta\s+|\s*\/\s*/i).map(part => {
    const raw = key(part).replace(/^(?:ayuntamiento de|ayuntamiento del|commune de|commune d|mairie de|ville de)\s+/, '');
    return raw.endsWith(' udala') ? raw.replace(/\s+udala$/, '').replace(/(?:ko|go)$/, '') : raw;
  });
  const matches = parts.map(part => places.get(part)).filter((place): place is { name: string; province: DirectoryProvince } => Boolean(place));
  if (!matches.length || matches.some(place => place.province !== matches[0].province)) return null;
  return { name: institution, province: matches[0].province };
}
