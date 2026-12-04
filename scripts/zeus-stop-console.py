"""Send Ctrl+C only to a console owned by this Control Center's ZEUS."""
import ctypes
import os
import sys
import time

kernel = ctypes.windll.kernel32
owner = int(sys.argv[1])
expected = {owner, int(sys.argv[2]), os.getpid()}
kernel.FreeConsole()
if not kernel.AttachConsole(owner):
    sys.exit(3)
processes = (ctypes.c_uint32 * 64)()
count = kernel.GetConsoleProcessList(processes, 64)
if not count or count > 64 or set(processes[:count]) - expected:
    sys.exit(4)
kernel.SetConsoleCtrlHandler(None, True)
if not kernel.GenerateConsoleCtrlEvent(0, 0):
    sys.exit(5)
time.sleep(0.5)
kernel.FreeConsole()
