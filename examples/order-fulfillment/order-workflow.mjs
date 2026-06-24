export class OrderWorkflow {
  constructor({ stock, paymentApproved, expedited }) {
    this.stock = stock;
    this.paymentApproved = paymentApproved;
    this.expedited = expedited;
    this.reservedSku = null;
    this.paid = false;
    this.fulfillment = null;
    this.events = [];
  }

  hasStock() {
    return this.stock > 0;
  }

  reserve(sku) {
    if (!this.hasStock()) throw new Error('out of stock');
    this.stock -= 1;
    this.reservedSku = sku;
    this.events.push('reserved');
  }

  isPaymentApproved() {
    return this.paymentApproved;
  }

  capturePayment() {
    if (!this.paymentApproved) throw new Error('payment declined');
    this.paid = true;
    this.events.push('paid');
  }

  needsExpedite() {
    return this.expedited;
  }

  scheduleExpress() {
    if (!this.paid) throw new Error('payment required');
    this.fulfillment = 'express';
    this.events.push('express');
  }

  scheduleStandard() {
    if (!this.paid) throw new Error('payment required');
    this.fulfillment = 'standard';
    this.events.push('standard');
  }
}
