import {test,expect}from'@playwright/test';
const titles={es:'Explorar oposiciones',eu:'Oposaketak arakatu',fr:'Explorer les concours'};
test('all locale URLs render translated HTML, metadata and source pages on the server',async({request})=>{
 for(const locale of ['es','eu','fr']as const){const response=await request.get('/'+locale);expect(response.status()).toBe(200);const html=await response.text();expect(html).toContain(`<html lang="${locale}"`);expect(html).toContain(titles[locale]);}
 const sources=await request.get('/fr/sources');expect(sources.status()).toBe(200);expect(await sources.text()).toContain('Sources et couverture');
 expect((await request.get('/de')).status()).toBe(404);expect((await request.get('/fr/api/convocatorias')).status()).toBe(404);
});
test('language switches preserve filters, favorites, the current page and original official content',async({page,request})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/es');await page.getByRole('checkbox',{name:'Bizkaia',exact:true}).check();
 await expect(page.locator('.opposition-card').first()).toBeVisible();await expect(page.getByRole('progressbar',{name:'Carga del catálogo'})).toHaveCount(0,{timeout:15000});
 const first=page.locator('.opposition-card').first();const title=await first.getByRole('heading').innerText();const href=await first.getByRole('link',{name:'Ver ficha',exact:true}).getAttribute('href');
 await first.locator('.bookmark-button').click();
 await page.getByRole('button',{name:'Euskara',exact:true}).click();await expect(page).toHaveURL(/\/eu$/);await expect(page.locator('html')).toHaveAttribute('lang','eu');
 await expect(page.getByRole('heading',{name:titles.eu,exact:true})).toBeVisible();await expect(page.getByRole('checkbox',{name:'Bizkaia',exact:true})).toBeChecked();
 await expect(page.locator('.opposition-card').first()).toBeVisible();await expect(page.getByRole('progressbar',{name:'Katalogoaren karga'})).toHaveCount(0,{timeout:15000});
 await page.getByRole('link',{name:'Ikusi fitxa',exact:true}).first().click();await expect(page).toHaveURL(/\/eu\/oposaketak\//);await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Français',exact:true}).click();await expect(page).toHaveURL(/\/fr\/concours\//);await expect(page.locator('html')).toHaveAttribute('lang','fr');
 await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Quelles conditions remplir ?',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Enregistré',exact:true})).toHaveAttribute('aria-pressed','true');
 const {calls}=await(await request.get('/api/convocatorias')).json();const id=href!.split('/').pop();const call=calls.find((c:{id:string})=>c.id===id);
 await expect(page.getByRole('link',{name:call.isDemo?'Consulter le portail officiel de l’emploi':'Consulter la fiche officielle',exact:true})).toHaveAttribute('href',call.sourceUrl);
 await page.getByRole('link',{name:'Retour à la recherche',exact:true}).click();await expect(page.getByRole('checkbox',{name:'Biscaye',exact:true})).toBeChecked();
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('oposaketia:profile:v1')!));expect(stored).toMatchObject({provinces:['Bizkaia']});expect(stored).not.toHaveProperty('categories');expect(stored).not.toHaveProperty('qualifications');expect(stored.favorites).toContain(id);
 await page.getByRole('link',{name:'Sources',exact:true}).click();await expect(page).toHaveURL(/\/fr\/sources$/);await expect(page.getByRole('heading',{name:'Sources et couverture',exact:true})).toBeVisible();
 await page.goto('/');await expect(page).toHaveURL(/\/fr$/);await expect(page.getByRole('heading',{name:titles.fr,exact:true})).toBeVisible();expect(errors).toEqual([]);
});
test('language selectors, multi-select filters and translated 404 pages work on mobile',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 for(const locale of ['es','eu','fr']as const){await page.goto('/'+locale);await expect(page.getByRole('heading',{name:titles[locale],exact:true})).toBeVisible();await expect(page.getByTestId('language-switcher')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 await page.getByRole('checkbox',{name:'Biscaye',exact:true}).check();await page.getByRole('checkbox',{name:'Guipuscoa',exact:true}).check();await page.reload();await expect(page.getByRole('checkbox',{name:'Biscaye',exact:true})).toBeChecked();
 await page.goto('/eu/oposaketak/no-existe');await expect(page.getByRole('heading',{name:'Ez dugu oposaketa hori aurkitu.',exact:true})).toBeVisible();await expect(page.locator('html')).toHaveAttribute('lang','eu');
});
test('old Spanish slugs redirect to canonical language URLs without losing the query',async({request})=>{
 const cases=[['/eu/fuentes?x=1','/eu/iturriak?x=1'],['/fr/fuentes','/fr/sources'],['/eu/oposiciones/sample?ref=old','/eu/oposaketak/sample?ref=old'],['/fuentes','/eu/iturriak']];
 for(const [oldPath,newPath] of cases){const response=await request.get(oldPath,{maxRedirects:0});expect(response.status()).toBe(308);const destination=new URL(response.headers().location,response.url());expect(destination.pathname+destination.search).toBe(newPath);}
 expect((await request.get('/fr/api/convocatorias',{maxRedirects:0})).status()).toBe(404);
});
test('switching language on the sources page changes its URL slug',async({page})=>{
 await page.goto('/es/fuentes');
 await page.getByRole('button',{name:'Euskara',exact:true}).click();await expect(page).toHaveURL(/\/eu\/iturriak$/);
 await page.getByRole('button',{name:'Français',exact:true}).click();await expect(page).toHaveURL(/\/fr\/sources$/);
 await expect(page.getByRole('heading',{name:'Sources et couverture',exact:true})).toBeVisible();
});
test('explicit language URLs remain usable when localStorage is unavailable',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError');}}));
 await page.goto('/fr');await expect(page.getByRole('heading',{name:titles.fr,exact:true})).toBeVisible();await page.getByRole('button',{name:'Euskara',exact:true}).click();await expect(page.getByRole('heading',{name:titles.eu,exact:true})).toBeVisible();
});
