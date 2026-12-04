/**
 * @arquivo  commitlint.config.cjs
 * @resumo   Exige mensagens de commit no padrão Conventional Commits.
 * @porque   O histórico precisa ser legível por pessoas e automações de release.
 * @modulo   M1 Fundação
 */
module.exports = {
  extends: ['@commitlint/config-conventional'],
};
