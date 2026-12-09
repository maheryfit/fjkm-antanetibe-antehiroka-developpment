import { configure } from '@testing-library/react';

// Sous charge (toute la suite en parallèle), un rendu jsdom dépasse parfois la seconde par défaut.
configure({ asyncUtilTimeout: 4000 });

// jsdom ne fournit pas les dialogues modaux.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};

