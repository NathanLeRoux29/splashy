import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Repris de Murphy (ae6a511:apps/server/test/deployCompose.test.ts), adapté à Splashy.
// Le dossier deploy/ n'est pas du TypeScript : ces tests vérifient le contenu des
// fichiers de déploiement (compose.yaml, unités systemd) avec des assertions de texte,
// et, quand l'outil est présent, la validation hors ligne `docker compose config`
// (qui ne démarre aucun conteneur).

const repoRoot = join(import.meta.dirname, '..', '..', '..');
const composeFile = join(repoRoot, 'deploy', 'compose.yaml');

// Les lignes de commentaire ne comptent pas dans les assertions de structure.
function withoutComments(text: string): string {
  return text
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n');
}

describe('deploy/compose.yaml', () => {
  const text = withoutComments(readFileSync(composeFile, 'utf8'));

  it('définit splashy dans un projet nommé, sans chemin absolu ni secret', () => {
    expect(text).toMatch(/^name: splashy$/m);
    expect(text).not.toMatch(/\/home\//);
    // Côté machine, tout passe par SPLASHY_HOME ou un chemin relatif au dépôt :
    // les chemins absolus restent permis seulement du côté des conteneurs (target:).
    expect(text).not.toMatch(/env_file:.*\//);
    expect(text).not.toMatch(/source: \//);
    expect(text).not.toMatch(/SECRET=/);
    expect(text).not.toMatch(/API_KEY=/);
  });

  it('définit splashy : image du dépôt, redémarrage, arrêt propre, port 3001', () => {
    expect(text).toMatch(/dockerfile: apps\/server\/Dockerfile/);
    expect(text).toMatch(/image: splashy-server:\$\{SPLASHY_IMAGE:-latest\}/);
    expect(text).toMatch(/restart: unless-stopped/);
    expect(text).toMatch(/stop_grace_period: 20s/);
    expect(text).toMatch(/'3001:3001'/);
  });

  it('branche splashy sur la configuration hors du dépôt et le dossier des données', () => {
    expect(text).toMatch(/env_file:[\s\S]*?\$\{SPLASHY_HOME:-\$HOME\/splashy\}\/splashy\.env/);
    expect(text).toMatch(/source: \$\{SPLASHY_HOME:-\$HOME\/splashy\}\/data[\s\S]*?target: \/data/);
    expect(text).toMatch(/create_host_path: false/);
    expect(text).toMatch(/TZ: Europe\/Paris/);
  });

  describe('validé par docker compose config (quand il est disponible)', () => {
    const splashyHome = mkdtempSync(join(tmpdir(), 'splashy-compose-'));
    let available = false;

    beforeAll(() => {
      try {
        execFileSync('docker', ['compose', 'version'], { stdio: 'ignore' });
        // Le fichier d'environnement doit exister pour la validation.
        writeFileSync(join(splashyHome, 'splashy.env'), 'ACCESS_TOKEN=essai\n');
        available = true;
      } catch {
        available = false; // Pas de Docker ici : le test de structure ci-dessus suffit.
      }
    });

    afterAll(() => {
      rmSync(splashyHome, { force: true, recursive: true });
    });

    it('produit une configuration valide, avec les chemins de SPLASHY_HOME résolus', () => {
      if (!available) return;
      const resolved = execFileSync('docker', ['compose', '-f', composeFile, 'config'], {
        cwd: repoRoot,
        encoding: 'utf8',
        env: {
          ...process.env,
          SPLASHY_HOME: splashyHome,
          SPLASHY_IMAGE: 'abc1234',
        },
      });
      // `docker compose config` ne rend pas les chemins env_file : il se contente
      // de les exiger (voir le test suivant). Le reste de la configuration :
      expect(resolved).toContain(join(splashyHome, 'data'));
      expect(resolved).toContain('target: /data');
      expect(resolved).toContain('TZ: Europe/Paris');
      expect(resolved).toContain('image: splashy-server:abc1234');
      expect(resolved).toContain('stop_grace_period: 20s');
      expect(resolved).toMatch(/published: "3001"/);
    });

    it('exige le fichier splashy.env dans SPLASHY_HOME', () => {
      if (!available) return;
      const absent = join(splashyHome, 'absent');
      expect(() =>
        execFileSync('docker', ['compose', '-f', composeFile, 'config'], {
          cwd: repoRoot,
          encoding: 'utf8',
          env: { ...process.env, SPLASHY_HOME: absent },
        }),
      ).toThrow();
    });

    it('retombe sur $HOME/splashy quand SPLASHY_HOME n’est pas réglée', () => {
      if (!available) return;
      // Avec HOME = <tmp>, le défaut vaut <tmp>/splashy : le fichier d'environnement
      // et le dossier de données y attendus.
      const splashyDefault = join(splashyHome, 'splashy');
      mkdirSync(splashyDefault, { recursive: true });
      writeFileSync(join(splashyDefault, 'splashy.env'), 'ACCESS_TOKEN=essai\n');
      const withoutSplashyHome = { ...process.env };
      delete withoutSplashyHome['SPLASHY_HOME'];
      const resolved = execFileSync('docker', ['compose', '-f', composeFile, 'config'], {
        cwd: repoRoot,
        encoding: 'utf8',
        env: { ...withoutSplashyHome, HOME: splashyHome, SPLASHY_IMAGE: 'abc1234' },
      });
      expect(resolved).toContain(join(splashyDefault, 'data'));
    });
  });
});
