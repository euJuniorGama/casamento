// Regras dos avisos: node testes/avisos.mjs
import assert from 'node:assert';
import { chave, daPessoa, hojeSP, mensagem } from '../supabase/functions/avisos/regras.ts';
const h = '2027-03-10', t = (id, quem, prazo, feita = false) => ({ id, titulo: 'T' + id, quem, prazo, feita });
const L = [t('1', 'Os dois', '2027-03-10'), t('2', 'Cintia', '2027-03-11'), t('3', 'Junior', '2027-03-13'), t('4', 'Junior', '2027-03-14'), t('5', 'Os dois', '2027-03-01'), t('6', 'Junior', '2027-03-10', true), t('7', 'Junior', null)];
assert.deepEqual(daPessoa(L, 'Junior', h).map((x) => x.id), ['5', '1', '3']); assert.deepEqual(daPessoa(L, 'Cintia', h).map((x) => x.id), ['5', '1', '2']);
assert.equal(chave(L[1], h), '2|2027-03-11|vespera'); assert.equal(chave(L[2], h), '3|2027-03-13|antes'); assert.equal(chave(L[0], h), '1|2027-03-10|hoje'); assert.equal(chave(L[4], h), '5|2027-03-01|passou');
assert.deepEqual(mensagem([L[2]], h), { titulo: 'Vence em 3 dias', corpo: 'T3' }); assert.match(mensagem(Array(6).fill(L[0]), h).corpo, /E mais 2$/);
assert.equal(hojeSP(new Date('2027-03-11T01:00:00Z')), '2027-03-10');
console.log('avisos: tudo certo');
