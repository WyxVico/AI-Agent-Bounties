import test from 'node:test';
import assert from 'node:assert/strict';
import { eligible, classify, owner, render, slugFrom, selectPreview } from './sync.mjs';

const example = {owner: {login: owner}, name: 'new-game', private: false, visibility: 'public', topics: ['makefun']};

test('Only public original entries by this owner', () => {
  assert.ok(eligible(example));
  for (const change of [{private:true}, {visibility:'private'}, {owner:{login:'somebody-else'}},
    {fork:true}, {disabled:true}, {name:'../README'}, {name:'AI-Agent-Bounties'}, {name:owner},
    {topics:[],homepage:'https://make.fun.example.com/bounty/something'}]) {
    assert.ok(!eligible({...example,...change}));
  }
});

test('Bounty homepage also works without the topic', () => {
  const homepage='https://make.fun/bounty/best-flight-game-01?utm_source=github';
  assert.ok(eligible({...example, topics:[], homepage}));
  assert.equal(slugFrom(homepage),'best-flight-game-01');
  assert.equal(classify(example,null),'Games');
  const tool = {...example, name:'tool'};
  assert.equal(classify(tool,'token-radar-01'),'Data-Tools');
  assert.equal(classify(tool,'new-kind'),'Other');
});

test('Preview selection is deterministic and excludes unsafe filenames', () => {
  const files = ['screenshots/2-play.jpg', 'screenshots/1-home.png','screenshots/0.svg','screenshots/../file.jpg','screenshots/0".jpg']
    .map(path=>({type:'blob',path,size:5000}));
  assert.equal(selectPreview(files),'screenshots/1-home.png');
  assert.equal(selectPreview(files,files[0].path),files[0].path);
  assert.equal(selectPreview([]),null);
});

test('A new submission gets an index link and a folder even if it lacks images', () => {
  const item = {name:'new-game', title:'New Game', group:'Games', date:'2026-12-01', slug:'new-game-01'};
  const docs = render([item]);
  assert.ok(docs.get('README.md').includes('Games/new-game/'));
  assert.ok(docs.get('Games/new-game/README.md').includes('https://github.com/WyxVico/new-game'));
  assert.ok(docs.get('README.md').includes('https://make.fun/badge/new-game-01/WyxVico/new-game/rank.svg'));
  assert.deepEqual(render([item]), docs);
});
