export class OnboardingSession {
  constructor() {
    this.email = null;
    this.verified = false;
    this.workspace = null;
  }

  collectEmail(email) {
    this.email = email;
  }

  verifyEmail() {
    if (!this.email) throw new Error('email required');
    this.verified = true;
  }

  createWorkspace(name) {
    if (!this.verified) throw new Error('email must be verified');
    this.workspace = name;
  }
}
