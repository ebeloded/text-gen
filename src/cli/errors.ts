export class CliUsageError extends Error {
  readonly usage: string;

  constructor(message: string, usage: string) {
    super(`${message}\n\n${usage}`);
    this.name = "CliUsageError";
    this.usage = usage;
  }
}

export class CliInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CliInputError";
  }
}
