const buildInfo = new URL('https://blomkampen.joakimgrunander.workers.dev/build-info.json');
buildInfo.searchParams.set('webbtest', crypto.randomUUID());

const expected = process.env.EXPECTED_COMMIT ?? '';
const isCommit = (value) => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);

if (expected && !isCommit(expected)) {
  throw new Error('Ange hela commit-SHA:n med 40 hextecken.');
}

const response = await fetch(buildInfo, {
  headers: { 'Cache-Control': 'no-cache' },
  signal: AbortSignal.timeout(15000),
});

if (!response.ok) {
  throw new Error('Produktionsversionen kunde inte hämtas. HTTP ' + response.status);
}

const { commit } = await response.json();

if (!isCommit(commit)) {
  throw new Error('Produktionssidan saknar en verifierbar commit.');
}

if (expected && commit !== expected) {
  throw new Error('Cloudflare visar ' + commit + '. Förväntad version är ' + expected + '.');
}

console.log(commit);
