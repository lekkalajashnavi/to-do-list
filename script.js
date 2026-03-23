const api = "http://localhost:5000/tasks";
let currentFilter = "all";

// Prevent duplicate notifications
const notifiedTasks = new Set();

// ------------------------------
// 🔔 Notification Permission + Auto Check
// ------------------------------
window.addEventListener("load", () => {
  if ("Notification" in window) {
    if (Notification.permission !== "granted") {
      Notification.requestPermission();
    }
  }

  fetchTasks();

  // Check every 1 minute
  setInterval(fetchTasks, 60000);
});

// ------------------------------
// ➕ Add Task
// ------------------------------
async function addTask() {
  const textInput = document.getElementById("taskInput");
  const dateInput = document.getElementById("dateInput");
  const timeInput = document.getElementById("timeInput");
  const importantInput = document.getElementById("important");

  const text = textInput.value.trim();
  const date = dateInput.value;
  const time = timeInput.value;
  const important = importantInput ? importantInput.checked : false;

  if (!text || !date || !time) {
    alert("Please enter Task, Date and Time");
    return;
  }

  try {
    await fetch(api, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        date,
        time,
        important,
        completed: false
      })
    });

    // Clear inputs
    textInput.value = "";
    dateInput.value = "";
    timeInput.value = "";
    if (importantInput) importantInput.checked = false;

    fetchTasks(); // refresh list
  } catch (err) {
    console.error("Error adding task:", err);
  }
}

// ------------------------------
// 📥 Fetch Tasks
// ------------------------------
async function fetchTasks() {
  try {
    const res = await fetch(api);
    const tasks = await res.json();

    checkNotifications(tasks);
    displayTasks(tasks);
  } catch (err) {
    console.error("Error fetching tasks:", err);
  }
}

// ------------------------------
// 📋 Get Task Status
// ------------------------------
function getStatus(task) {
  if (task.completed) return "completed";

  const now = new Date();
  const taskDateTime = new Date(task.date + "T" + task.time);

  if (now > taskDateTime) return "overdue";
  return "pending";
}

// ------------------------------
// 📋 Display Tasks
// ------------------------------
function displayTasks(tasks) {
  const list = document.getElementById("taskList");
  list.innerHTML = "";

  const now = new Date();

  tasks.forEach(task => {
    const status = getStatus(task);

    // Apply filter
    if (currentFilter !== "all") {
      if (currentFilter === "important" && !task.important) return;
      if (currentFilter !== "important" && status !== currentFilter) return;
    }

    const li = document.createElement("li");

    if (status === "completed") li.classList.add("completed");
    if (status === "overdue") li.style.borderLeft = "5px solid red";
    if (task.important) li.classList.add("important");

    const taskTime = new Date(task.date + "T" + task.time);
    let timeLeftMsg = "";

    if (!task.completed && taskTime > now) {
      const diffMinutes = Math.floor((taskTime - now) / 60000);
      timeLeftMsg = `🕒 ${diffMinutes} minutes left`;
    }

    li.innerHTML = `
      <div>
        <b>${task.text}</b><br>
        📅 ${task.date} ⏰ ${task.time}<br>
        Status: <b>${status.toUpperCase()}</b>
        ${timeLeftMsg ? `<br>${timeLeftMsg}` : ""}
      </div>

      <div>
        <button onclick="toggleComplete('${task._id}', ${task.completed})">✔</button>
        <button onclick="toggleImportant('${task._id}', ${task.important})">⭐</button>
        <button onclick="editTask('${task._id}', '${task.text}', '${task.date}', '${task.time}')">✏</button>
        <button onclick="deleteTask('${task._id}')">❌</button>
      </div>
    `;

    list.appendChild(li);
  });
}

// ------------------------------
// ✅ Toggle Complete
// ------------------------------
async function toggleComplete(id, status) {
  await fetch(`${api}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ completed: !status })
  });

  notifiedTasks.delete(id);
  fetchTasks();
}

// ------------------------------
// ⭐ Toggle Important
// ------------------------------
async function toggleImportant(id, status) {
  await fetch(`${api}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ important: !status })
  });

  fetchTasks();
}

// ------------------------------
// ❌ Delete Task
// ------------------------------
async function deleteTask(id) {
  await fetch(`${api}/${id}`, { method: "DELETE" });

  notifiedTasks.delete(id);
  fetchTasks();
}

// ------------------------------
// ✏ Edit Task
// ------------------------------
function editTask(id, oldText, oldDate, oldTime) {
  const newText = prompt("Edit Task:", oldText);
  if (!newText) return;

  const newDate = prompt("Edit Date (YYYY-MM-DD):", oldDate);
  if (!newDate) return;

  const newTime = prompt("Edit Time (HH:MM):", oldTime);
  if (!newTime) return;

  const newImportant = confirm("Mark as Important?");

  fetch(`${api}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: newText,
      date: newDate,
      time: newTime,
      important: newImportant
    })
  }).then(() => {
    notifiedTasks.delete(id);
    fetchTasks();
  });
}

// ------------------------------
// 🔔 Notification Logic
// ------------------------------
function checkNotifications(tasks) {
  const now = new Date();

  tasks.forEach(task => {
    if (task.completed) return;

    const taskTime = new Date(task.date + "T" + task.time);
    const diff = taskTime - now;

    if (notifiedTasks.has(task._id)) return;

    // 🔴 Overdue
    if (diff <= 0) {
      new Notification("⚠ Overdue Task", {
        body: task.text + " is overdue!"
      });
      notifiedTasks.add(task._id);
      return;
    }

    // ⏳ 10 Minutes Left
    if (diff <= 600000 && diff > 540000) {
      new Notification("⏳ Task Reminder", {
        body: "10 minutes are left for task: " + task.text
      });
      notifiedTasks.add(task._id);
      return;
    }

    // ⏰ 1 Hour Left
    if (diff <= 3600000 && diff > 3540000) {
      new Notification("⏰ Task Reminder", {
        body: "1 hour is left for task: " + task.text
      });
      notifiedTasks.add(task._id);
      return;
    }
  });
}

// ------------------------------
// 🔘 Filter
// ------------------------------
function setFilter(type) {
  currentFilter = type;
  fetchTasks();
}