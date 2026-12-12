// Tests read Plot's key words as a PC writes them ("Ctrl Z"). Node's navigator
// names the machine it runs on, so on a Mac keymap.ts would write "⌘ Z" and
// the tests that spell keys would fail there only.
if (typeof navigator === "object") Object.defineProperty(navigator, "platform", { value: "Linux x86_64", configurable: true });
