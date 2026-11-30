# Staging upload and rendering test plan

Approval is pending. Run only against ClipCaptions Staging
(`bomxxiahhqbpfqptnbsp`) on the verified staging web deployment and worker.

## Before opening a gate

- Confirm the deployed web revision, worker image digest, Supabase project
  reference, and staging-only provider configuration. Record the initial
  web upload flag, database admission state, worker replica state and
  applicable paid-work settings.
- Verify closure using the checks below. Drain active publishers and workers
  and complete the pending disposable deletion cleanup. Verify the staging
  queue contains only fixtures authorized for processing before resuming it.
- Use fresh disposable accounts and short synthetic clips. Use a clip over
  one chunk for resume and a separate disposable allocation for the
  mid-transfer case. Agree on the test window, one worker replica, and the
  paid-attempt limits before opening gates.

## Test sequence

| Test | Gates needed | Check and reclose point |
| --- | --- | --- |
| Upload and publish | Open web uploads and database admission. Keep the worker paused and paid work closed. | Verify the owner can allocate, upload and finalize a synthetic clip. Verify one object and one ingest job after a repeated completion request. Check anonymous and cross-account access using only the disposable fixtures. Keep the window open only if the resume and closure tests follow immediately. |
| Resume | Same upload gates. Keep the worker paused and paid work closed. | Interrupt after a committed chunk. Use HEAD to verify the committed offset, retry with the old offset and expect `409`, then resume and compare the published bytes to the fixture. Proceed directly to the closure test or reclose both gates. |
| Mid-transfer closure | Start with both upload gates open. Keep the worker paused and paid work closed. | Hold one bounded PATCH in flight, close database admission and disable the web upload flag, then release the request. Record the in-flight response, committed byte count, next PATCH, HEAD and finalization separately. One PATCH already past its database check may commit its bounded chunk. Verify closure before doing anything else and leave both upload gates closed. |
| Ingest and rendering | Keep both upload gates closed. Resume one staging worker only. Open only the export paid-work gate and, if the approved ingest fixture uses Deepgram, its paid-work gate. | Use the published fixture from the earlier test. Verify ingest, caption editing, render completion, and owner playback of the synthetic export. After the approved jobs settle, close any paid-work gates opened for the run, pause or stop the worker, and verify idle state. |

## Verify closure

- Confirm the staging SQL Editor reports the stored singleton disabled and
  `clipcaptions_private.upload_admission_open() = false`. Where a valid
  pending fixture exists, verify bounded-upload HEAD returns no session.
- Confirm the active staging web deployment has
  `CLIPCAPTIONS_UPLOADS_ENABLED` unset or false. Confirm init and completion
  POSTs and chunk HEAD and PATCH all return `503` with private, no-store
  responses. Check for new publication or enqueue activity after closure.
- Confirm the worker platform shows zero running replicas or confirms the
  pause flag and queue-pause logs for every active replica. Verify any
  in-flight work drained, no new queue claims begin, and any opened paid-work
  controls are disabled again.
- On an unexpected write, claim, provider call or target mismatch, stop the
  run and restore closed settings immediately on the verified staging target.
  Record the affected fixture and observed state. Keep credentials, cookies,
  private object paths and signed URLs out of the report.
