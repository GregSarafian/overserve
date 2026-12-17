import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const instructions = readFileSync(new URL('../skills/overserve/SKILL.md', import.meta.url), 'utf8');
const example = instructions.split('```js\n')[1].split('```')[0].replaceAll('export function', 'function');

function browser(width, type) {
  const env = {
    navigator: { userAgent: 'iPhone Version/27.2 Safari/605.1' },
    devicePixelRatio: 3, visualViewport: { scale: 1 },
    matchMedia: () => ({matches: true}),
    screen: { width: 466, height: 678, orientation: { type } },
    innerWidth: width
  };
  runInNewContext(example, env);
  return env;
}

test('fresh tab keeps its side as Safari narrows the layout', () => {
  for (const [width, orientation, side] of [
    [466, 'portrait-primary', 'right'],
    [678, 'landscape-primary', 'left'],
    [678, 'landscape-secondary', 'right']
  ]) {
    const env = browser(width, orientation);
    assert.equal(env.measureDuoRail().side, side);
    assert.equal(env.measureDuoRail().rail, 0);
    env.innerWidth -= 84;
    assert.equal(env.measureDuoRail().side, side);
    assert.equal(env.measureDuoRail().rail, 84);
  }
});

test('regular iPhones, other browsers and zoomed views keep their layout', () => {
  for (const override of [
    {screen:{width:390, height:844}},
    {navigator:{userAgent:'iPhone CriOS/145 Version/27 Safari/605'}},
    {visualViewport:{scale:2}}
  ]) {
    const env = Object.assign(browser(382, 'portrait-primary'), override);
    assert.equal(env.measureDuoRail().side, null);
  }
});
