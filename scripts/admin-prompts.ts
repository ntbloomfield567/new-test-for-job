import readline from "node:readline";

export async function question(prompt: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) =>
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim());
    }),
  );
}

export async function passwordPrompt(prompt: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("Password input requires an interactive terminal.");
  }
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    const wasRaw = input.isRaw;
    let password = "";
    process.stdout.write(prompt);
    input.setRawMode(true);
    input.setEncoding("utf8");
    input.resume();
    const restore = () => {
      input.removeListener("data", onData);
      input.setRawMode(wasRaw ?? false);
      input.pause();
    };
    const onData = (chunk: string) => {
      for (const character of chunk) {
        if (character === "\u0003") {
          restore();
          process.stdout.write("\n");
          reject(new Error("Password entry cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          restore();
          process.stdout.write("\n");
          resolve(password);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          if (password.length > 0) {
            password = password.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        if (character >= " " && character !== "\u007f") {
          password += character;
          process.stdout.write("*");
        }
      }
    };
    input.on("data", onData);
  });
}

export function validateAdminPassword(password: string, minimumLength = 12): void {
  if (password.length < minimumLength) {
    throw new Error(`Password must be at least ${minimumLength} characters.`);
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Password must be no more than 72 UTF-8 bytes.");
  }
}
