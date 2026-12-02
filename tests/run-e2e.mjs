import { spawnSync } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixturePath = resolve(projectRoot, 'public/test-apartment.glb');
const nextCli = resolve(projectRoot, 'node_modules/next/dist/bin/next');
const playwrightCli = resolve(projectRoot, 'node_modules/@playwright/test/cli.js');
const supabaseCli = resolve(projectRoot, 'node_modules/supabase/dist/supabase.js');

function createApartmentFixture() {
  const positions = [
    [-0.32, -0.32, -0.32],
    [0.32, -0.32, -0.32],
    [-0.32, 0.32, -0.32],
    [0.32, 0.32, -0.32],
    [-0.32, -0.32, 0.32],
    [0.32, -0.32, 0.32],
    [-0.32, 0.32, 0.32],
    [0.32, 0.32, 0.32],
  ];
  const indices = [
    0, 2, 1, 2, 3, 1, 4, 5, 6, 5, 7, 6, 2, 6, 3, 3, 6, 7, 0, 1, 4, 1, 5, 4, 1, 3, 5, 3, 7, 5, 0, 4,
    2, 2, 4, 6,
  ];
  const binary = Buffer.alloc(168);

  positions.flat().forEach((value, index) => binary.writeFloatLE(value, index * 4));
  indices.forEach((value, index) => binary.writeUInt16LE(value, 96 + index * 2));

  const gltf = {
    asset: { version: '2.0', generator: 'Sims Quest E2E fixture' },
    scene: 0,
    scenes: [{ name: 'Test apartment', nodes: [0, 1, 2] }],
    nodes: [
      { name: 'laptop-work-room', mesh: 0, translation: [-0.82, 0, 0.57] },
      { name: 'coffee-maker', mesh: 0, translation: [0.82, 0, -0.57] },
      { name: 'Doors_FullOnly', children: [3] },
      { name: 'door-hinge-interior-01', mesh: 0, translation: [0, 0, 0] },
    ],
    meshes: [
      {
        primitives: [
          {
            attributes: { POSITION: 0 },
            indices: 1,
          },
        ],
      },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 8,
        type: 'VEC3',
        min: [-0.32, -0.32, -0.32],
        max: [0.32, 0.32, 0.32],
      },
      { bufferView: 1, componentType: 5123, count: 36, type: 'SCALAR' },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 96, target: 34962 },
      { buffer: 0, byteOffset: 96, byteLength: 72, target: 34963 },
    ],
    buffers: [{ byteLength: binary.length }],
  };
  const json = Buffer.from(JSON.stringify(gltf));
  const jsonPadding = (4 - (json.length % 4)) % 4;
  const paddedJson = Buffer.concat([json, Buffer.alloc(jsonPadding, 0x20)]);
  const totalLength = 12 + 8 + paddedJson.length + 8 + binary.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(paddedJson.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4);

  const binaryHeader = Buffer.alloc(8);
  binaryHeader.writeUInt32LE(binary.length, 0);
  binaryHeader.writeUInt32LE(0x004e4942, 4);

  return Buffer.concat([header, jsonHeader, paddedJson, binaryHeader, binary]);
}

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    env,
    stdio: 'inherit',
  });

  if (result.error) throw result.error;
  return result.status ?? 1;
}

function readLocalSupabaseEnvironment() {
  const result = spawnSync(process.execPath, [supabaseCli, 'status', '-o', 'env'], {
    cwd: projectRoot,
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error('Start local Supabase first with `npx supabase start`.');
  }

  return Object.fromEntries(
    result.stdout
      .split('\n')
      .map((line) => line.match(/^([A-Z_]+)="(.*)"$/))
      .filter(Boolean)
      .map(([, key, value]) => [key, value]),
  );
}

async function seedHostAccount(apiUrl, secretKey) {
  const supabase = createClient(apiUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const email = 'host@example.test';
  const { data: users, error: listError } = await supabase.auth.admin.listUsers();
  if (listError) throw listError;

  const previousUser = users.users.find((user) => user.email === email);
  if (previousUser) {
    const { error } = await supabase.auth.admin.deleteUser(previousUser.id);
    if (error) throw error;
  }

  const { error } = await supabase.auth.admin.createUser({
    email,
    password: 'host-test-password',
    email_confirm: true,
  });
  if (error) throw error;
}

await mkdir(dirname(fixturePath), { recursive: true });
await writeFile(fixturePath, createApartmentFixture());

let exitCode = 1;

try {
  const localSupabase = readLocalSupabaseEnvironment();
  await seedHostAccount(localSupabase.API_URL, localSupabase.SECRET_KEY);

  const testEnvironment = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: localSupabase.API_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: localSupabase.PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY: localSupabase.SECRET_KEY,
    HOST_EMAIL: 'host@example.test',
    NEXT_PUBLIC_APARTMENT_MODEL_URL: '/test-apartment.glb',
  };
  exitCode = run(process.execPath, [nextCli, 'build'], testEnvironment);

  if (exitCode === 0) {
    const browserTestEnvironment = {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: localSupabase.API_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: localSupabase.PUBLISHABLE_KEY,
      SUPABASE_SECRET_KEY: localSupabase.SECRET_KEY,
      HOST_EMAIL: 'host@example.test',
      PLAYWRIGHT_PORT: String(4000 + (process.pid % 2000)),
    };
    exitCode = run(process.execPath, [playwrightCli, 'test'], browserTestEnvironment);
  }
} finally {
  await rm(fixturePath, { force: true });
}

process.exitCode = exitCode;
