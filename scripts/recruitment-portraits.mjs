// Fire Emblem Wiki CDN paths. The numbered variants can also be costumes or
// flashbacks. Only use Part III portraits, plus the unnumbered Troy and Maxim
// portraits identified as "Five years later" by Anna's Notebook (troy, jester).
const later = {
  'alexandra': '5/52/Medium_portrait_alexandra_02_fe18.png',
  'anatolia': 'c/cb/Medium_portrait_anatolia_02_fe18.png',
  'bertrand': '7/7a/Medium_portrait_bertrand_04_fe18.png',
  'bonaventure': '6/6d/Medium_portrait_bonaventure_02_fe18.png',
  'buccar': '0/0d/Medium_portrait_buccar_02_fe18.png',
  'cai': '1/1b/Medium_portrait_cai_03_fe18.png',
  'catania': '0/04/Medium_portrait_catania_02_fe18.png',
  'dadao': '9/9a/Medium_portrait_dadao_02_fe18.png',
  'dante': '7/7f/Medium_portrait_dante_02_fe18.png',
  'diego': '2/24/Medium_portrait_diego_02_fe18.png',
  'dietrich': '1/13/Medium_portrait_dietrich_02_fe18.png',
  'esmeralda': 'f/f3/Medium_portrait_esmeralda_02_fe18.png',
  'fianna': '4/48/Medium_portrait_fianna_02_fe18.png',
  'gaitz': 'f/f9/Medium_portrait_gaitz_02_fe18.png',
  'goliath': '6/62/Medium_portrait_goliath_02_fe18.png',
  'halvin': '1/16/Medium_portrait_halvin_02_fe18.png',
  'inyoni': '8/81/Medium_portrait_inyoni_02_fe18.png',
  'io': '0/03/Medium_portrait_io_02_fe18.png',
  'jurah': '3/33/Medium_portrait_jurah_02_fe18.png',
  'leda': '9/9e/Medium_portrait_leda_02_fe18.png',
  'lilian': '5/5d/Medium_portrait_lilian_02_fe18.png',
  'loretta': 'a/a5/Medium_portrait_loretta_02_fe18.png',
  'ludia': '7/77/Medium_portrait_ludia_02_fe18.png',
  'lysander': 'e/e1/Medium_portrait_lysander_02_fe18.png',
  'maxim': '2/20/Medium_portrait_maxim_fe18.png',
  'mikaela': '2/2c/Medium_portrait_mikaela_02_fe18.png',
  'mu': '8/8e/Medium_portrait_mu_02_fe18.png',
  'nezha': '3/39/Medium_portrait_nezha_02_fe18.png',
  'noctula': '8/8d/Medium_portrait_noctula_02_fe18.png',
  'nydine': 'a/a7/Medium_portrait_nydine_02_fe18.png',
  'olympia': '6/6d/Medium_portrait_olympia_02_fe18.png',
  'orchel': '2/28/Medium_portrait_orchel_03_fe18.png',
  'peppe': '9/95/Medium_portrait_peppe_02_fe18.png',
  'peter': '7/74/Medium_portrait_peter_02_fe18.png',
  'seteth': '1/13/Medium_portrait_seteth_02_fe18.png',
  'sha-lan': 'd/d8/Medium_portrait_sha_lan_02_fe18.png',
  'simon': 'd/da/Medium_portrait_simon_02_fe18.png',
  'sirocco': '9/93/Medium_portrait_sirocco_02_fe18.png',
  'sofia': 'd/dd/Medium_portrait_sofia_02_fe18.png',
  'talimun': '8/8f/Medium_portrait_talimun_02_fe18.png',
  'theodora': 'f/fe/Medium_portrait_theodora_04_fe18.png',
  'tialla': '9/96/Medium_portrait_tialla_02_fe18.png',
  'tobias': '9/97/Medium_portrait_tobias_02_fe18.png',
  'troy': '6/6a/Medium_portrait_troy_fe18.png',
  'ultand': '6/6e/Medium_portrait_ultand_02_fe18.png',
  'ursula': '9/97/Medium_portrait_ursula_02_fe18.png',
};
// The square icons crop the tops of these characters' hair or headwear.
// Use the original busts when showing their larger profile portraits.
const laterArt = {
  bonaventure: '5/59/Portrait_bonaventure_02_fe18.png',
  cai: '0/0b/Portrait_cai_03_fe18.png',
  diego: 'a/a7/Portrait_diego_02_fe18.png',
  goliath: '1/19/Portrait_goliath_02_fe18.png',
  jurah: 'f/ff/Portrait_jurah_02_fe18.png',
  simon: '8/85/Portrait_simon_02_fe18.png',
};
const dlc = {
  aurora: { portrait: '9/97/Medium_portrait_aurora_fe18.png', art: '5/57/Portrait_aurora_fe18.png' },
  smyrnos: { portrait: '0/0e/Medium_portrait_smyrnos_fe18.png', art: '2/26/Portrait_smyrnos_fe18.png' },
  jurah: { portrait: 'a/a4/Medium_portrait_jurah_fe18.png', art: '5/59/Portrait_jurah_fe18.png' },
};

export function addRecruitmentPortraits(characters, assets) {
  function register(filename, source) {
    const file = 'portraits/' + filename + '.png';
    assets.set(file, 'https://cdn.fireemblemwiki.org/' + source);
    return './recruitment/' + file;
  }
  for (const c of characters) {
    const slug = c.portrait.split('/').pop().split('.')[0];
    if (later[slug]) c.laterPortrait = register(slug + '-later', later[slug]);
    if (laterArt[slug]) c.laterArt = register(slug + '-later-full', laterArt[slug]);
    const hd = dlc[slug];
    if (!hd) continue;
    c.portrait = register(slug, hd.portrait);
    c.art = register(slug + '-full', hd.art);
  }
}
