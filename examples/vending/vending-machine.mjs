export class VendingMachine {
  constructor() {
    this.credit = 0;
    this.lastDispensed = null;
  }

  insert(cents) {
    this.credit += cents;
  }

  dispense(item) {
    if (this.credit < 125) throw new Error('insufficient credit');
    this.credit -= 125;
    this.lastDispensed = item;
  }
}
