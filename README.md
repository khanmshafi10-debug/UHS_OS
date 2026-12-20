# UHS OS: an Android-style operating system

**Operating Systems course project · Android OS**

| Student ID | Name | Part of the project |
|---|---|---|
| 243582 | Muhammad Hassaan | Part 1: Android system architecture and the Linux kernel |
| 243588 | Muhammad Shafi | Part 2: Process management and CPU scheduling in Android |
| 243604 | Muhammad Usman | Part 3: Memory management in Android |

UHS OS is a phone operating system that looks and works like a modern Android phone (Material You design): boot animation, lock screen with fingerprint and PIN, home screen with widgets, app drawer with search, gesture navigation, recent apps, quick settings, notifications, an always-on display, a power menu, an app store and a full Settings app. Underneath the interface is a small kernel written from scratch. Every app you open becomes a real process in the kernel's process table. A live CPU scheduler shares one virtual CPU between those processes, a paging memory manager gives each one frames of RAM and swaps pages out when memory is full, and every file you save is stored on a virtual disk by a file system with inodes and blocks.

It is plain HTML, CSS and JavaScript with no frameworks and no build step, so it runs on any phone, tablet or computer with a web browser.

> UHS OS is an OS *simulator* that runs inside a browser, not a ROM you flash onto a phone. A real Android build (AOSP or LineageOS) needs more than 200 GB of disk space, Linux and many hours of compiling. A simulator lets every OS concept be seen and tested live, which is the point of the course. For the same reason, real Android apps (APK files, Google apps, the Play Store) cannot run in it.

## Live website

**https://uhs-os.vercel.app**: the project website, with the live OS, the screenshots and every download.

| Page | Link |
|---|---|
| Project website | https://uhs-os.vercel.app |
| UHS OS itself (full screen) | https://uhs-os.vercel.app/app/ |
| Download the whole project (.zip) | https://github.com/khanmshafi10-debug/UHS_OS/archive/refs/heads/main.zip |

## Project documents

Everything for the submission is in the [`docs`](docs) folder:

| Document | File |
|---|---|
| Project report (22 pages) | [PDF](docs/report/UHS-OS-Report.pdf) · [Word](docs/report/UHS-OS-Report.docx) |
| Documentary video (5 minutes, narrated, with captions) | [MP4](docs/video/UHS-OS-Documentary.mp4) · [subtitles](docs/video/UHS-OS-Documentary.srt) |
| Presentation (20 slides with speaker notes) | [PowerPoint](docs/presentation/UHS-OS-Presentation.pptx) · [PDF](docs/presentation/UHS-OS-Presentation.pdf) |
| Documentation and user guide | this README (sections 1 to 7) and the "User guide" chapter of the report |
| Screenshots | [`docs/screenshots`](docs/screenshots) |

---

## 1. How to run it

| Way | Steps |
|---|---|
| Online | Open https://uhs-os.vercel.app/app/ on a computer or a phone. On a phone choose **Add to Home screen**. |
| Download | Press **Download project** on the website (or **Code → Download ZIP** on GitHub), unzip it and open `app/index.html` in Chrome, Edge or Firefox. |
| Local server (best for the demo) | In this folder run `npx serve` or `python -m http.server`, then open the address it prints: the website opens, and **Try it live** starts the OS. |
| Tests | `node tests/kernel.test.js` (Node.js 16 or newer) |

### Using it like a phone

| Action | How |
|---|---|
| Unlock | Swipe up (or tap, or press Enter). With a PIN set, enter it on the keypad. Touch and hold the fingerprint icon to unlock with "fingerprint" (not right after a restart). |
| Home | Swipe up from the bar at the bottom, or tap it |
| Recent apps | Swipe up from the bar and hold, then let go |
| Back | Swipe in from the left or right edge of the screen, or press Esc |
| All apps / search | Swipe up on the home screen, or tap the search bar |
| Quick settings | Pull down from the top, or tap the status bar |
| Screen off / on | The button on the side of the phone |
| Power off / restart | Quick settings → power icon |
| 3-button navigation | Settings → System → Navigation mode |
| Developer options | Settings → About phone → tap **Build number** 7 times |

---

## 2. What is inside

### Android-style system interface

| Part | Details |
|---|---|
| Boot animation | UHS logo, loading dots and the live kernel log (memory, file system, system calls, services started by init) |
| Lock screen | Large clock, date, notifications, flashlight and Do not disturb shortcuts, fingerprint sensor, PIN keypad. Five wrong PINs lock input for 30 seconds. |
| Home screen | "At a glance" line, clock, live system widget (CPU ring, processes, memory), app grid, dock and search bar |
| App drawer | All apps A to Z; the search box also finds files on the disk |
| Recent apps | Live snapshots of every open app; swipe a card up to close it (its process exits), Clear all |
| Quick settings | Brightness, Internet, Bluetooth, Flashlight, Airplane mode, Dark theme, Battery saver, Do not disturb, CPU scheduler; notification list |
| Runtime permissions | Android-style "Allow Camera to take pictures?" dialog (While using the app / Only this time / Don't allow); the answer is stored by the package manager |
| Power | Power menu with Power off, Restart, Lock; real shutdown sequence (SIGTERM to all processes, sync, unmount) |
| Material You | 4 wallpapers or your own photo; each recolours the whole system, light and dark; optional themed icons |

### Apps (21)

| App | What it shows |
|---|---|
| Task Manager | Live process table, states, CPU % per process, PCB and page table of any process, CPU graph, RAM and swap map, interrupt counters, system-call log, kernel log. Start CPU jobs or a memory hog, kill processes, change priority. |
| Scheduler lab | FCFS, SJF, SRTF, Priority, preemptive Priority and Round Robin on your own process table: Gantt chart, CT/TAT/WT/RT, averages, CPU utilization, comparison of every algorithm. |
| Memory lab | Live RAM frames and swap of the running kernel; page replacement (FIFO, LRU, Optimal, Clock) step by step with Belady's anomaly; contiguous allocation (first, best, worst, next fit). |
| Files | File manager on the virtual disk: folders, files, rename, delete, properties (inode, owner, permissions, block list) and a block map of the disk. |
| Notes | Text editor whose notes are real files with inodes and blocks. |
| Terminal | Unix-like shell with 46 commands (`ls`, `cd`, `cat`, `ps`, `top`, `kill`, `free`, `df`, `chmod`, `sudo`, `grep`, `pm` ...), pipes, redirection, history and Tab completion. |
| Sync lab | Producer–consumer with semaphores; dining philosophers with a deadlocking and a deadlock-free strategy. |
| Banker's lab | Banker's algorithm: Allocation, Max, Available, Need, safety check step by step, resource requests. |
| Disk lab | FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK with the head path drawn. |
| Clock | Clock, timer (runs in the background and notifies you), stopwatch with laps. |
| Calendar | Month view and events, saved in the text file `~/Documents/calendar.txt` through the read/write system calls. |
| Store | Browse, download, install and uninstall apps. A download is a kernel process (`pm-download`) that needs Wi-Fi and free disk blocks. |
| Camera | Uses the device's real camera after a runtime permission; photos are saved as files in `~/Pictures`. The camera is released when the app goes to the background. |
| Photos | Gallery of `~/Pictures`; file details; set a photo as the wallpaper (colours are taken from it). |
| Video Player *(Store)* | Plays YouTube links in YouTube's own embedded player and video files from the device. |
| Music *(Store)* | Built-in tracks and your own songs. |
| Sketch *(Store)* | Draw with finger, mouse or pen: colours, sizes, eraser, undo; saves a picture to `~/Pictures`. |
| Coil *(Store game)* | A snake-style game. It pauses by itself when it leaves the screen, so it uses no CPU in the background (like Android's `onPause`). |
| Tic-tac-toe *(Store game)* | Play the phone (Easy, or Hard with minimax, which never loses) or a friend; shows how many positions minimax searched. |
| Settings | Network, Bluetooth, Apps (force stop), Notifications, Battery (usage by process), Storage, **Memory** (RAM use and the memory-extension size), Display, Wallpaper & style, Security (PIN), System, Developer options (scheduler, quantum, timer, kernel panic demo), About phone. |
| Calculator | Expression calculator with its own parser. |

### Kernel numbers

- 1 virtual CPU; one timer tick = 400 ms (200 ms Fast, 800 ms Slow, doubled by Battery saver)
- RAM: 128 frames × 32 MB = **4 GB**
- Memory extension (swap): 64 slots = 2 GB by default; Settings → Memory can set Off, 1 GB, 2 GB or 4 GB (applied at the next restart)
- Disk: 16384 blocks × 512 bytes = 8 MB, free-space bitmap, indexed allocation
- 19 system calls: `spawn`, `exit`, `kill`, `renice`, `getpid`, `sched_setscheduler`, `stat`, `readdir`, `read`, `write`, `mkdir`, `unlink`, `rename`, `chmod`, `pm_install`, `pm_uninstall`, `pm_list`, `perm_check`, `perm_set`
- Interrupts: 0 timer, 1 keyboard, 12 touch, 14 disk

---

## 3. OS concepts and where to see them

| Concept | Where to see it | Code |
|---|---|---|
| Boot sequence (bootloader, kernel, mount root, start init and services) | Boot animation log | `app/js/ui/shell.js` → `OS.boot` |
| Shutdown sequence (SIGTERM to every process, sync disk, unmount) | Quick settings → power → Power off | `shell.js` → `OS.shutdown` |
| Process, PCB, process table | Task Manager → tap a process | `app/js/kernel/process.js` |
| Process states: ready, running, waiting, zombie | Task Manager state column | `process.js` |
| Parent/child, `init` as PID 1, zombies reaped by init | PCB shows parent; finished jobs turn *zombie* then vanish | `process.js` → `P.exit` |
| Live CPU scheduling: RR, FCFS, SJF, Priority | Quick settings tile, Developer options, or Terminal `sched rr 3` | `process.js` |
| SJF burst prediction τ(n+1) = ½·t(n) + ½·τ(n), aging | PCB "Predicted burst τ" | `process.js` |
| App lifecycle (foreground, background, pause) | Coil pauses when you leave it; Camera releases the camera | `app/js/apps/coil.js`, `camera.js` |
| Killing a process (signals) | Recent apps, Settings → Apps → Force stop, Task Manager, `kill` | `process.js` → `P.kill` |
| Scheduling algorithms and metrics (CT, TAT, WT, RT) | Scheduler lab | `app/js/kernel/scheduler.js` |
| Interrupts | Task Manager → Interrupts | `app/js/kernel/core.js` |
| System calls | Task Manager → latest system calls; Terminal `syscalls` | `core.js` → `K.sys` |
| Paging, frames, page tables | Memory lab → Live RAM; PCB page table | `app/js/kernel/memory.js` |
| Swapping (LRU victim, kswapd), demand paging, page faults | Start a memory hog; Settings → Memory | `memory.js` |
| Out-of-memory killer | Start several memory hogs | `process.js` |
| Page replacement: FIFO, LRU, Optimal, Clock; Belady's anomaly | Memory lab → Paging; Terminal `pagesim` | `memory.js` |
| File system: inodes, directories, blocks, bitmap | Files; Terminal `stat`, `tree`, `df` | `app/js/kernel/fs.js` |
| Protection: rwx permissions, root and user, `sudo` | `echo x > /etc/hostname` fails; `sudo` works | `fs.js`, `terminal.js` |
| Package manager, runtime permissions | Store; Terminal `pm available`, `pm install coil`, `pm perms camera` | `app/js/kernel/pm.js` |
| Authentication: PIN, fingerprint, brute-force lockout | Settings → Security | `shell.js` |
| Virtual file system `/proc` | Terminal `cat /proc/meminfo` | `fs.js` |
| IPC with pipes | Terminal `ps \| grep root \| wc -l` | `terminal.js` |
| Semaphores, bounded buffer | Sync lab | `app/js/kernel/sync.js` |
| Deadlock and its prevention | Sync lab → Philosophers | `sync.js` |
| Deadlock avoidance: Banker's algorithm | Banker's lab; Terminal `banker` | `app/js/kernel/deadlock.js` |
| Disk scheduling | Disk lab | `app/js/kernel/disk.js` |
| Kernel panic | Developer options → Kernel panic demo (kills init) | `core.js` |
| Power management | Battery saver halves the timer frequency; battery use by process | `shell.js` |

---

## 4. Architecture

```
 ┌──────────────────────── User interface (app/js/ui, app/js/apps) ────────────────────────┐
 │ theme.js  icons, wallpapers, Material You colour themes                                  │
 │ shell.js  boot/shutdown, lock + PIN, home, drawer, windows, recents, quick settings,     │
 │           notifications, gestures, dialogs, status bar                                   │
 │ apps/     21 apps (Task Manager, labs, Files, Terminal, Store, Camera, games, ...)       │
 └──────────────┬──────────────────────────────────────────────────────────────────────────┘
                │  K.sys('spawn' | 'kill' | 'read' | 'write' | 'pm_install' | ...)   ← system calls
 ┌──────────────▼──────────────────────── Kernel (app/js/kernel) ──────────────────────────┐
 │ core.js     event bus, timer interrupt, interrupt counters, syscall table, dmesg, panic  │
 │ process.js  process table, PCB, scheduler (RR/FCFS/SJF/Priority), OOM killer             │
 │ memory.js   frames, page tables, swap, demand paging   + page-replacement algorithms     │
 │ fs.js       inodes, directories, blocks, bitmap, permissions, /proc, persistence         │
 │ pm.js       package manager: install/uninstall, packages.list, runtime permissions       │
 │ sync.js     semaphores, producer–consumer, dining philosophers                            │
 │ deadlock.js Banker's algorithm      scheduler.js / disk.js  teaching algorithms           │
 └──────────────────────────────────────────────────────────────────────────────────────────┘
```

Every timer tick (`core.js`):
1. Zombies are reaped and finished I/O moves processes from *waiting* back to *ready* (disk interrupt).
2. The scheduler may preempt the running process (quantum expired, or a higher priority is ready).
3. If the CPU is free, the scheduler picks the next process; its swapped-out pages are paged in first (page faults).
4. The running process uses one tick of CPU. It finishes, starts an I/O request (goes to *waiting*), or keeps running.
5. CPU statistics and the battery are updated, and the interface redraws only the app on screen.

---

## 5. Testing

`tests/kernel.test.js` checks the kernel against textbook answers (Silberschatz, *Operating System Concepts*). Run it with `node tests/kernel.test.js`. **All 63 checks pass**, including:

| Test | Expected | Result |
|---|---|---|
| FIFO / LRU / Optimal, reference string 7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1, 3 frames | 15 / 12 / 9 faults | pass |
| Belady's anomaly, 1 2 3 4 1 2 5 1 2 3 4 5 with FIFO | 9 faults (3 frames), 10 faults (4 frames) | pass |
| P1(0,8) P2(1,4) P3(2,9) P4(3,5): FCFS / SJF / SRTF average waiting time | 8.75 / 7.75 / 6.5 | pass |
| Round Robin q = 4 on bursts 24, 3, 3 | average waiting time 17/3 | pass |
| Disk, head 53, queue 98 183 37 122 14 124 65 67: FCFS / SSTF / SCAN | 640 / 236 / 236 cylinders | pass |
| Banker's textbook state | safe, sequence P1 P3 P4 P0 P2 | pass |
| File system | blocks freed on delete, user cannot write `/etc`, root can | pass |
| Package manager | install needs network and free blocks, uninstall frees blocks, permissions stored | pass |
| Kernel | zombies reaped, OOM killer keeps the system alive, frame table matches page tables, jobs finish under every policy, killing init panics | pass |
| Synchronization | semaphore invariants hold; naive philosophers deadlock, ordered ones never do | pass |

---

## 6. Suggested demo (6 minutes)

1. Reload the page: the boot animation and the kernel log (memory, file system, system calls, services started by `init`).
2. Swipe up to unlock. Pull down quick settings, move the brightness slider, turn on Airplane mode.
3. **Task Manager**: every app and service is a process. Tap one to show its PCB and page table. **Run CPU job** and watch it run, finish, become a *zombie* and get reaped.
4. **Store**: install Coil. The download is a process you can see in Task Manager. Play it, then go home: it pauses by itself.
5. **Settings → Wallpaper & style**: pick Sunset and the whole system recolours. **About phone**: tap Build number 7 times, then **Developer options**: switch the scheduler to Priority.
6. **Memory lab**: start memory hogs, see pages go to swap and page faults rise; then the OOM killer. **Settings → Memory** shows the 4 GB RAM and the memory extension.
7. **Terminal**: `ls -l`, `cat /proc/meminfo`, `ps | grep root | wc -l`, `pm available`, `kill 3` (denied), `sudo kill 3`.
8. **Scheduler lab**, **Sync lab** (make the philosophers deadlock), **Banker's lab**, **Disk lab**.
9. **Developer options → Kernel panic demo**: init is killed, the kernel panics and reboots, and your files are still there.

---

## 7. Files

```
index.html, site/            the project website (home page, downloads)
app/index.html               UHS OS: page, phone frame, system UI layout
app/css/os.css               all styles (Material You, light and dark)
app/js/kernel/               core, process, memory, fs, pm, scheduler, sync, deadlock, disk
app/js/ui/theme.js           icons, UHS logo, wallpapers, Material You themes
app/js/ui/shell.js           boot, lock, home, drawer, windows, recents, quick settings, gestures
app/js/apps/*.js             the 21 apps
app/js/main.js               start-up
app/manifest.webmanifest, app/sw.js, app/icon*   install to home screen + offline
tests/kernel.test.js         63 automated kernel tests
docs/                        report, presentation, screenshots
vercel.json                  website settings for Vercel
```
