const e=`https://cdn.jsdelivr.net/npm/pyodide@314.0.8/`,t=(async()=>{let{loadPyodide:t}=await import(
/* @vite-ignore */
`${e}pyodide.mjs`),n=await t({indexURL:e});return n.runPython(`"""Runs a learner's code against a problem's tests. Works in the browser through Pyodide and in plain Python."""

import ast
import contextlib
import io
import json
import traceback

FILE = "your code"
MAX_OUTPUT = 4000


def same(got, expected):
    """Like ==, but True isn't 1, at any depth. 1 and 1.0 still match."""
    if isinstance(got, bool) or isinstance(expected, bool):
        return got is expected
    if isinstance(expected, (list, tuple)):
        return type(got) is type(expected) and len(got) == len(expected) and all(map(same, got, expected))
    if isinstance(expected, dict):
        return isinstance(got, dict) and got.keys() == expected.keys() and all(same(got[k], expected[k]) for k in expected)
    return got == expected


def explain(error):
    """The error in one line, with the line number in the learner's own code."""
    message = f"{type(error).__name__}: {error.msg if isinstance(error, SyntaxError) else error}"
    if isinstance(error, SyntaxError):
        line = error.lineno
    else:
        lines = [frame.lineno for frame in traceback.extract_tb(error.__traceback__) if frame.filename == FILE]
        line = lines[-1] if lines else None
    return {"message": message, "line": line}


def short(value):
    text = repr(value)
    return text if len(text) <= 300 else text[:300] + "…"


def run(code, tests):
    printed = io.StringIO()
    results, error = [], None
    with contextlib.redirect_stdout(printed):
        try:
            compiled = compile(code, FILE, "exec")
            for test in tests:
                # Each test starts fresh, so one can't change the next.
                space = {"__name__": "__main__"}
                exec(compiled, space)
                result = {"call": test["call"], "expected": test["expected"], "got": None, "error": None, "passed": False}
                try:
                    got = eval(test["call"], space)
                    result["got"] = short(got)
                    result["passed"] = bool(same(got, ast.literal_eval(test["expected"])))
                except Exception as problem:
                    result["error"] = explain(problem)
                results.append(result)
        except (Exception, SystemExit) as problem:
            error = explain(problem)
    output = printed.getvalue()
    return {"results": [] if error else results, "error": error, "output": output[:MAX_OUTPUT], "cut": len(output) > MAX_OUTPUT}


def run_json(code, tests):
    return json.dumps(run(code, json.loads(tests)))
`),n.globals.get(`run_json`)})();t.then(()=>postMessage({type:`ready`}),()=>postMessage({type:`failed`})),onmessage=async({data:e})=>{let n=await t;postMessage({type:`started`}),postMessage({type:`done`,report:JSON.parse(n(e.code,e.tests))})};