import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {parseBiarritzListings,parseBiarritzCall} from '../scripts/scrapers/biarritz';

test('Biarritz listing discovers public dated documents and excludes internal offers',()=>{
 const html=`<h1>Emploi / Stage</h1><h2>Offres d'emploi</h2>
 <p><a href="/fileadmin/mediatheque/RH/Offre_d_emploi_DRH.pdf">DRH (H/F)</a> - Date limite de candidature 14/10/2026</p>
 <p><a href="/fileadmin/mediatheque/RH/Offre_Interne_Agent.docx">Agent interne</a> - 23/10/2026</p>
 <p><a href="/fileadmin/mediatheque/RH/nouvelle-offre.docx">Nouvelle offre</a> - 12/01/2027</p>`;
 const listings=parseBiarritzListings(html);
 assert.equal(listings.length,2);
 assert.equal(listings[1].deadline,'2027-01-12');
 const call=parseBiarritzCall(listings[1],{text:'La Ville de Biarritz recrute. '.repeat(20),sha256:'abc'},'2026-12-21T00:00:00Z');
 assert.equal(call.status,'Abierta');assert.equal(call.documents[0].url,listings[1].url);
});
