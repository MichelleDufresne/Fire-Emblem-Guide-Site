const messages = {
  MID_WINRULE_KL_02_1: 'Break one enemy barrier, then defeat the enemy.',
  MID_WINRULE_KL_02_2: 'Break all enemy barriers, then defeat the enemy.',
  MID_WINRULE_SC00_16: 'Destroy the Netherworld pillar.',
  MID_WINRULE_SC11_01_1: 'Seize the red gemstone.',
  MID_WINRULE_SC12_08_1: 'Activate all control devices.',
  MID_WINRULE_SC13_00_1: 'Bring Theodora to the destination.',
  MID_WINRULE_SC13_10: 'Seize the ore.',
  MID_WINRULE_SC13_11_2: 'Your army obtains the orb, or the enemy loses its orb.',
  MID_WINRULE_SC14_05_2: 'Bring Leda to the destination.',
  MID_WINRULE_SC30_08: 'Reach the destination.',
  MID_WINRULE_SCXX_02: 'Activate all altar mechanisms.',
  MID_WINRULE_SCXX_04: 'Your army defeats more than half of the giants.',
  MID_WINRULE_SCXX_05: 'Recover all merchant cargo, or defeat all enemies.',
  MID_WINRULE_SCXX_07_1: 'Escort all mobile civilians to the destination.',
  MID_WINRULE_SCXX_07_2: 'Bring Anatolia to the destination.',
  MID_LOSERULE_SC11_03: 'The carriage is destroyed, or Cai is defeated.',
  MID_LOSERULE_SC12_08_1: '10 turns elapse, or Dietrich is defeated.',
  MID_LOSERULE_SC13_09: '20 turns elapse, or Theodora is defeated.',
  MID_LOSERULE_SC13_11_2: 'The enemy obtains the orb, or your army loses its orb.',
  MID_LOSERULE_SCXX_00: 'The enemy reaches the destination.',
  MID_LOSERULE_SCXX_01: 'The enemy reaches the destination.',
  MID_LOSERULE_SCXX_04: 'The enemy defeats more than half of the giants.',
  MID_LOSERULE_SCXX_05_2: 'A thief carrying merchant cargo reaches the destination.',
  MID_LOSERULE_SCXX_07: 'Three civilians are defeated.'
};

function objective(rule) {
  if (rule.api.endsWith('SetMID')) {
    const [id, turns] = rule.args;
    if (messages[id]) return messages[id];
    if (turns > 0) return `${turns} turns elapse.`;
    throw new Error(`Untranslated objective: ${id}`);
  }
  if (rule.api === 'WinRuleSetDestroyBoss' && rule.args[0] === 1) return 'Defeat the designated enemy targets.';
  if (rule.api === 'WinRuleSetEnemyNumberLessThanOrEqual' && rule.args[0] === 0) return 'Defeat all enemies.';
  if (rule.api === 'LoseRuleSetDestroyUnit') return 'The designated ally is defeated.';
  return null;
}

export function battleObjectives(record) {
  // Scripts may replace an objective mid-battle; these are phase hints, not simultaneous conditions.
  const victory = [...new Set(record.rules.filter(rule => rule.api.startsWith('Win')).map(objective).filter(Boolean))];
  const defeat = [...new Set(record.rules.filter(rule => rule.api.startsWith('Lose')).map(objective).filter(Boolean))];
  return { victory, defeat, mapSize: record.mapSize };
}
