export const learningDescriptions={
  'SID_ファイアー':'Basic fire magic that attacks with a fireball.',
  'SID_サンダー':'Basic thunder magic that calls down a localized lightning strike.',
  'SID_ボルガノン':'Advanced fire magic that burns everything around the target.',
  'SID_トロン':'Advanced thunder magic that pierces the enemy with a powerful electric blast.',
  'SID_ライア':'Restores a little HP to an ally. Has a small chance to restore an additional 100 HP.',
  'SID_レスキア':'Moves a nearby ally to a space adjacent to the user.',
  'SID_リブロー':'Restores HP to a distant ally.',
  'SID_レスキュー':'Moves a distant ally to a space adjacent to the user.',
  'SID_引き寄せ':'[Infantry] Moves an adjacent ally into the user’s space while the user moves one space backward. Cannot target large units.',
  'SID_ぶっ飛ばし':'[Infantry] Pushes an adjacent ally three spaces away from the user. Cannot target large units.',
  'SID_ウィンド':'Basic wind magic that attacks with a blade of vacuum. Effective against fliers.',
  'SID_シェイバー':'Advanced wind magic that attacks with blades of air. Effective against fliers.',
  'SID_リザイア':'Restores HP equal to half the damage dealt.',
  'SID_エンジェル':'Attacks with purifying light. Effective against netherfiends.',
  'SID_バサーク':'Inflicts confusion on an enemy.',
  'SID_バックアサルト':'After combat, allows the user to move up to two spaces.',
  'SID_レスト':'Removes an ally’s status conditions.',
  'SID_リジェイア':'Restores a little HP to an ally at the start of each phase for five turns.',
  'SID_対騎兵戦略':'Inflicts Hit/Avo−5 on cavalry enemies within two spaces.',
  'SID_対騎兵戦略＋':'Inflicts Hit/Avo−5 on cavalry enemies within three spaces.',
  'SID_エクスカリバー':'High-level wind magic that tears through the target with a huge wind blade. Effective against fliers.',
  'SID_ライブ':'Restores HP to an ally.',
  'SID_マジックシールド':'Grants an ally Res+10 until the user’s next phase.',
  'SID_リカバー':'Restores a large amount of HP to an ally.',
  'SID_サンダーストーム':'Long-range thunder magic. Cannot make follow-up attacks.',
  'SID_フリーズ':'Prevents an enemy from moving.',
  'SID_虚脱の冥呪':'Inflicts Collapse, halving the enemy’s Hit. Ends after one combat or one turn.',
  'SID_鈍化の冥呪':'Inflicts Slow, halving the enemy’s attack speed. Ends after one combat or one turn.',
  'SID_オーラ':'Creates beams of light beneath the target to burn it.',
  'SID_歩行再移動':'[Infantry] Allows the user to move one space after combat.',
  'SID_リザーブ':'Restores HP to allies within a wide area.',
  'SID_ワープ':'Moves an ally to a space within five spaces.',
  'SID_バリアー':'Halves the damage an ally takes in their next combat.',
  'SID_体当たり':'[Infantry] Pushes an adjacent ally one space away from the user. Cannot target large units.',
  'SID_対魔法戦略':'Inflicts Hit/Avo−5 on enemies equipped with magic within two spaces.',
  'SID_ブリザー':'Basic ice magic that freezes the target.',
  'SID_アイスブレード':'Advanced ice magic that attacks with frozen blades.',
  'SID_対狙撃戦略':'Inflicts Hit/Avo−5 on enemies equipped with bows within two spaces.',
  'SID_対飛行戦略':'Inflicts Hit/Avo−5 on flying enemies within two spaces.',
  'SID_バックブロー':'After combat, allows the user to move up to one space.',
  'SID_トーチ':'Grants vision+3 until the user’s next phase.',
  'SID_エマージス':'Grants an ally Ddg+30 until the user’s next phase.',
  'SID_葬騎の連撃':'Attacks twice consecutively, dealing 70% damage with each strike. Grants Hit+10 against cavalry.',
  'SID_助太刀の構え':'Extends Brave Assist to allies within two spaces until the user’s next phase.',
  'SID_サイレス':'Prevents an enemy from using magic.',
  'SID_対狙撃戦略＋':'Inflicts Hit/Avo−5 on enemies equipped with bows within three spaces.',
  'SID_対魔法戦略＋':'Inflicts Hit/Avo−5 on enemies equipped with magic within three spaces.',
  'SID_対飛行戦略＋':'Inflicts Hit/Avo−5 on flying enemies within three spaces.',
  'SID_アロー':'Attacks the enemy with sharp arrows of magical energy.',
  'SID_用心棒の構え':'Extends Caretaker to allies within two spaces until the user’s next phase.',
  'SID_スターライト':'Sweeps the target with starlight. Effective against netherfiends.',
  'SID_ドーラ△':'Attacks the enemy with concentrated dark matter.',
  'SID_スライムB':'Attacks with the digestive fluid of an artificial life-form.',
  'SID_デスΓ':'An artificial reaper leads the target to death. High critical rate.',
  'SID_ルナΛ':'Attacks the target from within, ignoring its Res.',
  'SID_ダークスパイクΤ':'Magic that is effective against cavalry.',
  'SID_彷徨える壁[アナトリア]':'Creates a crystal pillar at a chosen location.',
  'SID_大地の顎':'Crushes the target with enormous jaws. Damage is calculated against the enemy’s physical defense.',
  'SID_裁きの剣':'Attacks twice with an independently moving giant sword. Damage is calculated against the enemy’s physical defense.'
};

export const parameterNames={
  '耐久消耗':'Durability cost','内射程':'Min range','外射程':'Max range','物攻修正':'Physical Mt',
  '魔攻修正':'Magic Mt','命中修正':'Hit','必杀修正':'Crit','威力':'Might','回避修正':'Avoid',
  '使用次数（耐久）':'Uses','重量':'Weight','最小射程':'Min range','最大射程':'Max range',
  '命中':'Hit','必杀':'Crit','必避修正':'Dodge','攻速修正':'Attack speed','物防修正':'Def',
  '魔防修正':'Res','HP消耗':'HP cost','使用次数':'Uses'
};
export const iconAliases={
  'SID_雲手の教え':'SID_[e]雲手の教え[表示]',
  'SID_守護騎士の教え':'SID_[e]守護騎士の教え[表示]',
  'SID_鎧葬流の教え':'SID_[e]鎧葬流の教え[表示]',
  'SID_助太刀の構え':'SID_[e]助太刀の構え[効果]',
  'SID_用心棒の構え':'SID_[e]用心棒の構え[効果]'
};
const initialSkills={
  PID_ティアラ:['SID_攻勢指揮'],PID_オリンピア:['SID_情動の呪歌'],PID_イシュマール:['SID_旋風槍'],
  PID_コウカ:['SID_ボルガノン'],PID_トロイア:['SID_豪拳一撃'],PID_ディートリヒ:['SID_燕返し'],
  PID_ファビオ:['SID_ライブ'],PID_エスメラルダ:['SID_旋風槍'],PID_ミカエラ:['SID_スパイク'],
  PID_ボナパルテ:['SID_ライブ'],PID_リリアン:['SID_曲射'],PID_アナトリア:['SID_ボルガノン'],PID_オルヘル:['SID_スターライト']
};
const holyFlame={
  PID_カイ:['SID_冥炎弾','SID_冥炎波','SID_冥炎星','SID_冥静（カイ）','SID_掌握スキル（カイ）'],
  PID_ベルトラン:['SID_覇ノ覚醒','SID_閃ノ覚醒','SID_理ノ覚醒','SID_嵐ノ覚醒','SID_冥狂（ベルトラン）','SID_暴走スキル（ベルトラン）'],
  PID_ディートリヒ:['SID_抵抗スキル（ディートリヒ）','SID_影刃','SID_影縛','SID_影滅'],
  PID_オルヘル:['SID_シュトラール','SID_ランツェ','SID_エリザベート','SID_機構スキル'],
  PID_セオドラ:['SID_轟土','SID_大轟土','SID_彗星煌弾','SID_冥静（セオドラ）','SID_掌握スキル（セオドラ）'],
  PID_タリムーン:['SID_抵抗スキル（タリムーン）','SID_虚脱の冥呪','SID_鈍化の冥呪','SID_凶運の冥呪','SID_攻転の冥呪','SID_防転の冥呪'],
  PID_レダ:['SID_熱狂の歌','SID_冷狂の歌','SID_滅冥の歌','SID_怨嗟の歌','SID_熱狂の歌＋','SID_熱狂の歌＋＋','SID_冷狂の歌＋','SID_冷狂の歌＋＋','SID_狂騒の歌','SID_女神の舞','SID_冥狂（レダ）','SID_暴走スキル（レダ）'],
  PID_アナトリア:['SID_龍波０','SID_天柱スキル（アナトリア）'],
  PID_イシュマール:['SID_白鴉烈光槍０','SID_天柱スキル（イシュマール）']
};
const uniqueMagic={PID_アナトリア:['SID_彷徨える壁[アナトリア]','SID_硝子の車輪','SID_裁きの剣','SID_大地の顎'],PID_コウカ:['SID_彷徨える壁','SID_硝子の車輪']};
const excluded={PID_アナトリア:['SID_砂嵐の大隊','SID_無垢なる巨人','SID_龍波１','SID_龍波１（七星回旋）','SID_龍波１（七星遁甲）','SID_流気功２','SID_流気功３'],PID_イシュマール:['SID_白鴉烈光槍１']};
export const secretSkills=['血牙','燕落とし','流水','巨撃割り','不動貫槍','必殺砕き','遠雷','破邪鉄拳','絶刃'].map(name=>({id:'SID_秘伝・'+name,kind:2,level:0,category:0,rank:0,common:true}));
export function includeLearning(pid,s){
  return !['SID_魂魄の天冠[セオドラ]','SID_重装素質'].includes(s.id)&&!(excluded[pid]||[]).includes(s.id)&&!s.id.startsWith('SID_秘伝・');
}
export function learningEntry(pid,s){
  const initial=!s.common&&(s.level===1||(initialSkills[pid]||[]).includes(s.id)||(s.rank===0&&s.level===0&&s.kind===10)||(pid==='PID_アナトリア'&&s.id==='SID_流気功１'));
  const secret=s.id.startsWith('SID_秘伝・');
  const category=pid==='PID_オルヘル'&&s.id==='SID_スターライト'?6:s.category;
  const group=secret?'secret':category===7||(holyFlame[pid]||[]).includes(s.id)?'holy':(uniqueMagic[pid]||[]).includes(s.id)?'unique':!(pid==='PID_オルヘル'&&s.id==='SID_スターライト')&&((!s.common&&s.rank===0&&(s.level>0||s.kind===1)&&s.kind!==2)||(initial&&s.rank===0&&s.kind!==2))?'level':String(category);
  return {id:s.id,level:s.level,rank:s.rank,category,common:!!s.common,initial,group};
}
