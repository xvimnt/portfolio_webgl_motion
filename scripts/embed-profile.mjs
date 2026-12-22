import { readFileSync, writeFileSync } from "fs";
import path from "path";

const profilePath = path.join(process.cwd(), "data", "profile.md");
const outPath = path.join(process.cwd(), "lib", "profileContent.generated.ts");

const content = readFileSync(profilePath, "utf-8");
const ts = `// Auto-generated from data/profile.md by scripts/embed-profile.mjs\nexport const PROFILE_CONTEXT = ${JSON.stringify(content)};\n`;
writeFileSync(outPath, ts, "utf-8");
console.log(`Embedded data/profile.md (${content.length} chars) -> lib/profileContent.generated.ts`);
