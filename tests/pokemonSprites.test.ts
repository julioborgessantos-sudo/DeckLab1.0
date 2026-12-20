import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getLimitlessSpriteUrl,
  resolveDeckSpriteSlugs,
} from '../src/utils/pokemonSprites';

test('resolveDeckSpriteSlugs extrai 1 ou 2 sprites estilo Limitless TCG', () => {
  assert.deepEqual(resolveDeckSpriteSlugs('Dragapult ex'), ['dragapult']);
  assert.deepEqual(resolveDeckSpriteSlugs('Charizard ex / Pidgeot ex'), [
    'charizard',
    'pidgeot',
  ]);
  assert.deepEqual(resolveDeckSpriteSlugs('Kangaskhan / Lillie\'s Clefairy ex'), [
    'kangaskhan',
    'clefairy',
  ]);
  assert.deepEqual(resolveDeckSpriteSlugs("N's Zoroark ex"), ['zoroark']);
  assert.deepEqual(resolveDeckSpriteSlugs('Honchkrow / Porygon2'), [
    'honchkrow',
    'porygon2',
  ]);
});

test('resolveDeckSpriteSlugs trata Paradox, Ogerpon, Mega e arquétipos especiais', () => {
  assert.deepEqual(resolveDeckSpriteSlugs('Raging Bolt ex / Teal Mask Ogerpon ex'), [
    'raging-bolt',
    'ogerpon',
  ]);
  assert.deepEqual(resolveDeckSpriteSlugs('Wellspring Mask Ogerpon / Noctowl'), [
    'ogerpon-wellspring',
    'noctowl',
  ]);
  assert.deepEqual(resolveDeckSpriteSlugs('Mega Rayquaza ex'), ['rayquaza-mega']);
  assert.deepEqual(resolveDeckSpriteSlugs('Mega Lucario ex'), ['lucario-mega']);
  assert.deepEqual(resolveDeckSpriteSlugs('Mega Gardevoir ex'), [
    'gardevoir-mega',
  ]);
  assert.deepEqual(resolveDeckSpriteSlugs('Mega Gengar ex'), ['gengar-mega']);
  assert.deepEqual(resolveDeckSpriteSlugs('Zoroark ex do N'), ['zoroark']);
  assert.deepEqual(resolveDeckSpriteSlugs('Lost Box'), ['comfey', 'sableye']);
  assert.deepEqual(resolveDeckSpriteSlugs('Ancient Box'), [
    'roaring-moon',
    'flutter-mane',
  ]);
});

test('resolveDeckSpriteSlugs combina nome do deck e arquétipo sem duplicar, ignora preenchimentos e usa cardList como fallback', () => {
  assert.deepEqual(resolveDeckSpriteSlugs('Dragapult Dusknoir', 'Dragapult ex'), [
    'dragapult',
  ]);
  assert.deepEqual(resolveDeckSpriteSlugs('Dragapult / Dusknoir', 'Dragapult ex'), [
    'dragapult',
    'dusknoir',
  ]);
  assert.deepEqual(
    resolveDeckSpriteSlugs('Meu Deck Torneio', 'Mega Lucario ex'),
    ['lucario-mega'],
  );
  assert.deepEqual(
    resolveDeckSpriteSlugs('Regidrago VSTAR', 'Wellspring Ogerpon'),
    ['ogerpon-wellspring', 'regidrago'],
  );
  assert.deepEqual(
    resolveDeckSpriteSlugs(
      'Lista Secreta',
      'Baralho Principal',
      'Pokémon: 12\n3 Mega Lucario ex MEG 113\n4 Riolu SVI 112\n2 Lunatone MEW 74',
    ),
    ['lucario-mega', 'riolu'],
  );
  assert.deepEqual(resolveDeckSpriteSlugs('Desconhecido'), []);
  assert.deepEqual(resolveDeckSpriteSlugs('   '), []);
});

test('getLimitlessSpriteUrl gera URL oficial Gen 9 do Limitless TCG', () => {
  assert.equal(
    getLimitlessSpriteUrl('dragapult'),
    'https://r2.limitlesstcg.net/pokemon/gen9/dragapult.png',
  );
  assert.equal(
    getLimitlessSpriteUrl('rayquaza-mega'),
    'https://r2.limitlesstcg.net/pokemon/gen9/rayquaza-mega.png',
  );
});
