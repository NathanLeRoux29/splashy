import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Repris de Murphy (ae6a511:apps/server/test/deployUnits.test.ts), adapté à Splashy.
// Les unités systemd utilisateur de deploy/ : du texte, vérifié par assertions
// de contenu. Aucun chemin absolu : le dossier de l'utilisateur passe par %h,
// le reste par SPLASHY_HOME (défaut $HOME/splashy) résolu par le script.

const repoRoot = join(import.meta.dirname, '..', '..', '..');
const deployDir = join(repoRoot, 'deploy');

function unit(name: string): string {
  return readFileSync(join(deployDir, name), 'utf8');
}

describe('deploy/splashy-update.service', () => {
  const text = unit('splashy-update.service');

  it('lance le script du clone en oneshot, sans chemin absolu', () => {
    expect(text).toMatch(/Type=oneshot/);
    expect(text).toMatch(/ExecStart=%h\/splashy\/src\/deploy\/splashy-update/);
    expect(text).not.toMatch(/\/home\//);
    // La construction peut prendre plusieurs minutes : le délai par défaut de
    // systemd (90 s) tuerait la mise à jour en pleine construction.
    expect(text).toMatch(/TimeoutStartSec=/);
  });

  it('décrit son rôle en français', () => {
    expect(text).toMatch(/^Description=Mise à jour du serveur Splashy depuis dev$/m);
  });
});

describe('deploy/splashy-update.timer', () => {
  const text = unit('splashy-update.timer');

  it('déclenche le service toutes les 5 minutes et au démarrage, même raté', () => {
    expect(text).toMatch(/Unit=splashy-update\.service/);
    expect(text).toMatch(/OnBootSec=/);
    expect(text).toMatch(/OnUnitActiveSec=5min/);
    expect(text).toMatch(/Persistent=true/);
  });

  it("s'installe avec les minuteurs de la session", () => {
    expect(text).toMatch(/WantedBy=timers\.target/);
    expect(text).not.toMatch(/\/home\//);
  });
});
