/**
 * Mots devinables, comparés après mise en minuscules et retrait des chiffres et signes finaux.
 * ponytail: liste courte ; la remplacer par le contrôle de fuite (PASSWORD_BREACH_CHECK) quand il sera écrit.
 */
export const COMMON_BASES = new Set([
  'password', 'passwordpassword', 'motdepasse', 'azerty', 'azertyuiop', 'qwerty', 'qwertyuiop', 'admin',
  'administrator', 'administrateur', 'administratera', 'welcome', 'bienvenue', 'tongasoa', 'iloveyou', 'letmein',
  'fitiavana', 'antanetibe', 'fjkmantanetibe', 'fiangonana', 'jesosy', 'jesosykristy', 'andriamanitra', 'madagascar',
  'madagasikara', 'antananarivo', 'abcdefghijkl', 'sunshine', 'football', 'changeme',
]);
