import assert from 'node:assert/strict';
import {test} from 'node:test';
import {IRURTZUN_MUSIC_PROCESSES,parseIrurtzunMusic2026} from '../scripts/scrapers/irurtzun-music-2026';

for(const process of IRURTZUN_MUSIC_PROCESSES){
  const document=`http://www.irurtzun.eus/wp-content/uploads/sites/28/2026/09/${process.document}`;
  const label=process.slug==='flauta-travesera-convocatoria'?'Resolución Nº 420':'Propuesta de resolución';
  const html=`<body><p><a href="${document}">${label}</a></p></body>`;
  test(`Irurtzun: verified ${process.title} document leaves unverified deadline open`,()=>{
    const call=parseIrurtzunMusic2026(process.slug,html,process.sha256,'2026-12-20T04:58:42Z');
    assert.equal(call.organization,'Ayuntamiento de Irurtzun / Irurtzungo Udala');
    assert.equal(call.title,process.title);
    assert.equal(call.deadline,null);
    assert.equal(call.status,'Pendiente de confirmar');
    assert.deepEqual(call.topics,[]);
    assert.equal(call.documents[0]?.sha256,process.sha256);
  });
  test(`Irurtzun: changed ${process.title} document or link stops extraction`,()=>{
    assert.throws(()=>parseIrurtzunMusic2026(process.slug,html,'0'.repeat(64),'2026-12-20T04:58:42Z'));
    assert.throws(()=>parseIrurtzunMusic2026(process.slug,html.replace(document,'https://other.example/file.pdf'),process.sha256,'2026-12-20T04:58:42Z'));
  });
}
