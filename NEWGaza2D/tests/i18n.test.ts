import test from 'node:test';
import assert from 'node:assert/strict';
import { t,setLanguage,currentLanguage } from '../src/i18n';
import { BUILDINGS,DISTRICTS,EQUIPMENT,projects } from '../src/catalog';
import dictionary from '../src/translations.en.json';
test('both languages work locally, preserve numbers and use complete catalog/district translations',()=>{
  try{
    setLanguage('ar');assert.equal(t('مدرسة'),'مدرسة');assert.equal(currentLanguage(),'ar');
    setLanguage('en');
    for(const label of ['عملة','جوهرة','جواهر','وحدة حديد','وحدة خشب','حظ أوفر','لا جائزة'])
      assert.doesNotMatch(t(label),/[\u0600-\u06ff]/u,label);
    for(const def of [...BUILDINGS,...DISTRICTS,...Object.values(EQUIPMENT),...projects(false)]){
      assert.doesNotMatch(t(def.name),/[\u0600-\u06ff]/u,def.name);
    }
    assert.equal(t('100,000 / 15%'),'100,000 / 15%');
    assert.match(t('مدرسة'),/school/i);
    assert.match(t('مستشفى'),/hospital/i);
    assert.doesNotMatch(t('الخدمات العامة 10 من 100'),/[\u0600-\u06ff]/u);
    for(const [ar,en] of Object.entries(dictionary)){
      assert.ok(en.trim(),ar);
      assert.doesNotMatch(en,/[\u0600-\u06ff]/u,ar);
    }
  }finally{setLanguage('ar');}
});
