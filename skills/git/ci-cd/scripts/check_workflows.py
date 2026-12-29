"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""

 ██╗  ██╗ █████╗ ██████╗ ████████╗ █████╗ ███╗   ██╗██╗ █████╗
 ╚██╗██╔╝██╔══██╗██╔══██╗╚══██╔══╝██╔══██╗████╗  ██║██║██╔══██╗
  ╚███╔╝ ███████║██████╔╝   ██║   ███████║██╔██╗ ██║██║███████║
  ██╔██╗ ██╔══██║██╔══██╗   ██║   ██╔══██║██║╚██╗██║██║██╔══██║
 ██╔╝ ██╗██║  ██║██║  ██║   ██║   ██║  ██║██║ ╚████║██║██║  ██║
 ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═══╝╚═╝╚═╝  ╚═╝

Edition:
##  06/10/2026 by Tsukini

File Name:
##  check_workflows.py

File Description:
##  Check GitHub workflows: YAML syntax (actionlint when installed) and the user's conventions
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""

##### Import #####
# Import that can't be in the try
from sys import argv, exit, stderr

# Import that can be checked
try:
    from pathlib import Path # Used to find the workflows
    from shutil import which # Used to find actionlint
    import subprocess # Used to run actionlint
    import re # Used for the conventions
except ImportError as e:
    stderr.write(f"Import Error ({__file__}): {e}\n")
    exit(255)

# Check if the program is call and not imported
if __name__ != "__main__":
    stderr.write(f"The {__file__} can only be executed and not imported!\n")
    exit(255)

##### Const #####
NAME = re.compile(r"^.+ - .+|^.+ \((CI|CD|CI/CD)\)$") # Name - Kind [(CI|CD)] / Name (CI|CD) (as in the user's workflows)
IMAGES = re.compile(r"^ghcr\.io/tsukini22/(ci|unit-tests|mingw64-ci|mingw64-unit-tests|package|git)(:|$)")
ANNOTATION = re.compile(r"::(error|warning|notice)\b([^\"'\n]*)") # ::error title=<Title>,file=<file>::<message>
ANNOTATION_OK = re.compile(r"^( [A-Za-z]+=[^,:]*(,[A-Za-z]+=[^,:]*)*)?::")

##### Tools #####
def check(path: Path) -> list[str]:
    problems = []
    root = path.resolve().parent.parent.parent # <root>/.github/workflows/<file>
    exceptions = (root / "cmake" / "config" / "exceptions").is_dir()
    try:
        workflow = yaml.safe_load(path.read_text(encoding="utf-8"))
    except yaml.YAMLError as e:
        return [f"YAML error: {e}"]
    if not isinstance(workflow, dict):
        return ["not a workflow (no mapping at the root)"]
    if not NAME.match(str(workflow.get("name", ""))):
        problems.append(f"name '{workflow.get('name')}' is not 'Name - Kind (CI|CD)' / 'Name (CI|CD)'")
    jobs = workflow.get("jobs")
    if not isinstance(jobs, dict):
        return problems + ["no jobs (a mapping of jobs is expected)"]
    for job_id, job in jobs.items():
        if not isinstance(job, dict):
            problems.append(f"job {job_id}: not a mapping")
            continue
        # A job calling a reusable workflow has no runner nor steps of its own
        if "uses" in job:
            continue
        runs_on = str(job.get("runs-on", ""))
        if "vars.RUNNER" not in runs_on:
            problems.append(f"job {job_id}: runs-on '{runs_on}' (convention: ${{{{ vars.RUNNER }}}})")
        image = (job.get("container") or {}).get("image", "") if isinstance(job.get("container"), dict) else str(job.get("container") or "")
        # A computed image (matrix, output of a plan job) is only known at run time
        if image and not image.startswith("${{") and not IMAGES.match(image) and "slim" not in image and "alpine" not in image:
            problems.append(f"job {job_id}: image '{image}' (ghcr.io/tsukini22/* first, else a slim / alpine image)")
        for step in job.get("steps") or []:
            if not isinstance(step, dict):
                problems.append(f"job {job_id}: a step is not a mapping")
                continue
            run = str(step.get("run") or "")
            for kind, rest in ANNOTATION.findall(run):
                if not ANNOTATION_OK.match(rest):
                    problems.append(f"job {job_id}, step '{step.get('name', '?')}': malformed annotation '::{kind}{rest[:40].rstrip()}'"
                                    " (::error title=<Title>,file=<file>::<message>: no space after ',', '::' before the message)")
            key = str((step.get("with") or {}).get("key", "")) if isinstance(step.get("with"), dict) else ""
            if exceptions and "ccache" in key and "hashFiles" in key and "cmake/config/exceptions" not in key:
                problems.append(f"job {job_id}, step '{step.get('name', '?')}': ccache key without 'cmake/config/exceptions/**/*.json'"
                                " (the generated exception header changes with them)")
            commands = [line for line in run.strip().splitlines() if line.strip() and not line.rstrip().endswith("\\") and not line.strip().startswith("#")]
            if len(commands) > 1 and "set -e" not in run and "set -uo" not in run:
                problems.append(f"job {job_id}, step '{step.get('name', '?')}': multi-line run without set -euo pipefail")
            if "run" in step and "name" not in step and "\n" in run.strip():
                problems.append(f"job {job_id}: multi-line step without name")
    return problems

##### Program #####
if any(arg in ("-h", "--help") for arg in argv[1:]):
    print("Usage: check_workflows.py [workflow.yml ...]   (default: .github/workflows/*.yml of the current folder)\n"
        "Checks the YAML, actionlint when installed, and the conventions (name, runner, images, set -euo pipefail, step names)")
    exit(0)
try:
    import yaml # Used to parse the workflows (imported after --help: the help works without it)
except ImportError as e:
    stderr.write(f"Import Error ({__file__}): {e} (pip install --user pyyaml)\n")
    exit(255)
paths = [Path(p) for p in argv[1:]] or sorted(Path(".github/workflows").glob("*.y*ml"))
missing = [str(path) for path in paths if not path.is_file()]
if missing:
    stderr.write(f"Error: not found: {', '.join(missing)}\n")
    exit(1)
if not paths:
    stderr.write("Error: no workflow (give the files or run from the repository root)\n")
    exit(1)
status = 0
if which("actionlint"):
    status = subprocess.run(["actionlint", *map(str, paths)]).returncode
for path in paths:
    problems = check(path)
    for problem in problems:
        print(f"{path}: {problem}")
    status = status or (1 if problems else 0)
print("ok" if status == 0 else "problems found")
exit(status)
