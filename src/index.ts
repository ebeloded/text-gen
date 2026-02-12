#!/usr/bin/env bun

import { runCli } from "./cli/run";

await runCli(Bun.argv.slice(2));
