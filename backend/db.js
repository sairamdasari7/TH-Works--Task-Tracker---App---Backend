const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'data.json');

async function ensureFile() {
  try {
    await fs.promises.access(FILE, fs.constants.F_OK);
  } catch (e) {
    // create file with initial structure
    await fs.promises.writeFile(FILE, JSON.stringify({ tasks: [] }, null, 2));
  }
}

async function readData() {
  await ensureFile();
  const raw = await fs.promises.readFile(FILE, 'utf8');
  try {
    return JSON.parse(raw || '{"tasks":[]}');
  } catch (e) {
    // if file corrupted, reset it
    await fs.promises.writeFile(FILE, JSON.stringify({ tasks: [] }, null, 2));
    return { tasks: [] };
  }
}

async function writeData(data) {
  await fs.promises.writeFile(FILE, JSON.stringify(data, null, 2));
}

// helpers
function sortNewestFirst(arr) {
  return arr.slice().sort((a, b) => {
    if (a.created_at && b.created_at) return b.created_at.localeCompare(a.created_at);
    return Number(b.id) - Number(a.id);
  });
}

module.exports = {
  async allTasks() {
    const data = await readData();
    return sortNewestFirst(data.tasks || []);
  },

  async getTask(id) {
    const data = await readData();
    return (data.tasks || []).find(t => String(t.id) === String(id)) || null;
  },

  async addTask(task) {
    const data = await readData();
    const tasks = data.tasks || [];
    const nextId = tasks.length ? Math.max(...tasks.map(t => Number(t.id))) + 1 : 1;
    const toSave = { id: nextId, ...task };
    tasks.push(toSave);
    data.tasks = tasks;
    await writeData(data);
    return toSave;
  },

  async updateTask(id, patch) {
    const data = await readData();
    const tasks = data.tasks || [];
    const idx = tasks.findIndex(t => String(t.id) === String(id));
    if (idx === -1) return null;
    tasks[idx] = { ...tasks[idx], ...patch };
    data.tasks = tasks;
    await writeData(data);
    return tasks[idx];
  }
};
