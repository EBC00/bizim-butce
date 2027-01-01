#!/usr/bin/env node
// Siteyi derler ve GitHub Pages'in yayınladığı "gh-pages" dalına gönderir.
// Kullanım: npm run deploy
import { execFileSync, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'out');
const read = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const git = (...args) => execFileSync('git', args, { cwd: out, stdio: 'inherit' });

const remote = read('remote', 'get-url', 'origin');
const repo = remote.replace(/\/$/, '').replace(/\.git$/, '').split('/').pop();
// kullanici.github.io adlı depoda site kök adreste, diğerlerinde /depo-adi/ altında yayınlanır
const basePath = repo.endsWith('.github.io') ? '' : `/${repo}`;

execSync('npm run build', { cwd: root, stdio: 'inherit', env: { ...process.env, NEXT_PUBLIC_BASE_PATH: basePath } });
writeFileSync(resolve(out, '.nojekyll'), '');
git('init', '-q', '-b', 'gh-pages');
git('config', 'user.name', read('config', 'user.name'));
git('config', 'user.email', read('config', 'user.email'));
git('config', 'core.autocrlf', 'false');
git('config', 'credential.https://github.com.helper', '!gh auth git-credential');
git('add', '-A');
git('commit', '-q', '-m', 'Site yayını');
git('push', '-q', '--force', remote, 'gh-pages');
