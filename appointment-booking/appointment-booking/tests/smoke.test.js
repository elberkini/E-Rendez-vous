const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const projectDir = path.resolve(__dirname, "..");
const htmlFiles = fs.readdirSync(projectDir)
  .filter((file) => file.endsWith(".html"))
  .map((file) => path.join(projectDir, file));

test("all application JavaScript files have valid syntax", () => {
  const jsDir = path.join(projectDir, "js");
  const jsFiles = fs.readdirSync(jsDir).filter((file) => file.endsWith(".js"));

  assert.ok(jsFiles.length > 0, "expected JavaScript application files");

  for (const file of jsFiles) {
    const fullPath = path.join(jsDir, file);
    const result = spawnSync(process.execPath, ["--check", fullPath], {
      encoding: "utf8",
    });

    assert.equal(
      result.status,
      0,
      `${file} has invalid syntax:\n${result.stderr || result.stdout}`,
    );
  }
});

test("HTML pages reference existing local resources and pages", () => {
  assert.ok(htmlFiles.length > 0, "expected application HTML pages");

  for (const htmlFile of htmlFiles) {
    const html = fs.readFileSync(htmlFile, "utf8");
    const attributes = html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi);

    for (const [, value] of attributes) {
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value)) {
        continue;
      }

      const localPath = decodeURIComponent(value.split(/[?#]/, 1)[0]);
      if (!localPath) {
        continue;
      }

      const resolvedPath = path.resolve(path.dirname(htmlFile), localPath);
      assert.ok(
        resolvedPath.startsWith(`${projectDir}${path.sep}`),
        `${path.basename(htmlFile)} references a path outside the project: ${value}`,
      );
      assert.ok(
        fs.existsSync(resolvedPath),
        `${path.basename(htmlFile)} references a missing local file: ${value}`,
      );
    }
  }
});

test("home hero links to the staff and administration login page", () => {
  const html = fs.readFileSync(path.join(projectDir, "index.html"), "utf8");
  const heroLink = html.match(/<a href="staff-login\.html" class="btn btn-gold">([^<]+)<\/a>/);

  assert.ok(heroLink, "expected a staff login button in the home hero");
  assert.match(heroLink[1], /الدخول إلى الفضاء الإداري/);
});
