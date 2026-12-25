import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compileModuleActions } from '../src/modules/moduleRunner';
import { smokeTestModule } from '../src/modules/smokeTest';
import { validateGeneratedModule } from '../src/modules/moduleValidator';
import { TEMPLATES, buildTemplate } from '../src/templates';

console.log = () => {};

for (const tpl of TEMPLATES) {
  for (const lang of ['it', 'en']) {
    test(`template ${tpl.id} (${lang}) is valid and every action runs`, async () => {
      const { module } = buildTemplate(tpl, lang);
      const v = validateGeneratedModule(module);
      assert.ok(v.ok, v.ok ? '' : v.error);
      assert.equal(v.module.code, module.code.trim(), 'the source must compile as written');
      assert.deepEqual(v.module.manifest.permissions, module.manifest.permissions);
      const smoke = await smokeTestModule(v.module);
      assert.ok(smoke.ok, smoke.ok ? '' : smoke.error);
    });
  }
}

for (const dir of ['examples', 'examples/manual-tests']) {
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    test(`existing example ${file} still loads`, () => {
      const v = validateGeneratedModule(JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')));
      assert.ok(v.ok, v.ok ? '' : v.error);
    });
  }
}

test('the example shown to the model follows its own rules', async () => {
  const { buildSystemPrompt } = await import('../src/ai/modulePrompt');
  const line = buildSystemPrompt({ language: 'it' }).split('\n').find((l) => l.startsWith('{"manifest"'));
  const v = validateGeneratedModule(JSON.parse(line ?? ''));
  assert.ok(v.ok, v.ok ? '' : v.error);
  const smoke = await smokeTestModule(v.module);
  assert.ok(smoke.ok, smoke.ok ? '' : smoke.error);
  assert.doesNotThrow(() => compileModuleActions(v.module.code));
});
