const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

const nowISO = () => new Date().toISOString();
const dateOnly = s => s ? (new Date(s).toISOString().slice(0,10)) : null;

// POST /tasks
app.post('/tasks', async (req, res) => {
  try {
    const { title, description = '', priority = 'Medium', due_date = null, status = 'Todo' } = req.body || {};
    if (!title || !title.trim()) return res.status(400).json({ error: 'title required' });
    const created = nowISO();
    const due = dateOnly(due_date);
    const task = {
      title: title.trim(),
      description,
      priority,
      status,
      due_date: due,
      created_at: created
    };
    const saved = await db.addTask(task);
    res.status(201).json({ task: saved });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal' });
  }
});

// GET /tasks
app.get('/tasks', async (req, res) => {
  try {
    const rows = await db.allTasks();
    res.json({ tasks: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal' });
  }
});

// PATCH /tasks/:id
app.patch('/tasks/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const allowed = ['title','description','priority','status','due_date'];
    const patch = {};
    for (const k of allowed) if (k in req.body) patch[k] = req.body[k];
    if (Object.keys(patch).length === 0) return res.status(400).json({ error: 'no updatable fields' });
    patch.updated_at = nowISO();
    if ('due_date' in patch) patch.due_date = dateOnly(patch.due_date);
    const t = await db.updateTask(id, patch);
    if (!t) return res.status(404).json({ error: 'not found' });
    res.json({ task: t });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal' });
  }
});

// GET /insights
app.get('/insights', async (req, res) => {
  try {
    const tasks = await db.allTasks();
    const total = tasks.length;
    const byPriority = tasks.reduce((acc,t) => { acc[t.priority] = (acc[t.priority]||0)+1; return acc; }, {});
    const byPriorityArr = Object.entries(byPriority).map(([priority, c]) => ({ priority, c }));
    const today = new Date();
    const in3 = new Date(); in3.setDate(today.getDate() + 3);
    const dueSoon = tasks.filter(t => {
      if (!t.due_date) return false;
      const d = new Date(t.due_date);
      // compare only date parts
      return d >= new Date(today.toISOString().slice(0,10)) && d <= new Date(in3.toISOString().slice(0,10));
    }).length;
    let dominant = byPriorityArr.length ? byPriorityArr.sort((a,b)=>b.c-a.c)[0].priority : null;
    const summary = `You have ${total} task${total===1?'':'s'}. ${dominant ? 'Most are ' + dominant + ' priority. ' : ''}${dueSoon} due within 3 days.`;
    res.json({ total, byPriority: byPriorityArr, dueSoon, summary });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, ()=> console.log(`Backend (lowdb) running at http://localhost:${PORT}`));
