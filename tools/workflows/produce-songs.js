export const meta = {
  name: 'produce-songs',
  description: 'Compose, independently review (A&R + producer), revise and verify a batch of weekly Sonic Pi songs',
  phases: [
    { title: 'Compose', detail: 'write song.rb, lyrics.md, README.md; check and render until clean' },
    { title: 'Review', detail: 'independent A&R/lyric review and producer/mix review per song' },
    { title: 'Revise', detail: 'apply review findings, re-check, re-render' },
    { title: 'Verify', detail: 'adversarial verification, final scores, REVIEW.md' },
  ],
}

const REPO = '/home/user/52songs'
const weeks = (args && args.weeks) || []
const pad = w => String(w).padStart(2, '0')

const common = (ww, stage) => `PROJECT: 52songs, repository ${REPO} (work from that directory). Its CLAUDE.md is already in your context: it defines the deliverables, the song.rb format and the tools: tools/check.rb (a seconds-long dry run in a real Sonic Pi runtime, with a musical lint and a lead sheet), tools/render.rb (an audio render with a mix report: offline in 14-25 s with --fast, in real time without it) and docs/samples.md (measured facts about every built-in sample). Nobody here can listen, so those tools are your ears: rely on what they report, not on assumption.
THIS SONG: week ${ww}. Its brief is .work/concepts/week-${ww}.json. An overview of all 52 songs is .work/concepts/slate_table.md.
SHARED MACHINE: other weeks are being produced at the same time. Touch only week-${ww}/ and .work/week-${ww}/. Never edit tools/, docs/, CLAUDE.md, the slate or another week. Never start, stop or kill audio servers yourself: the tools manage them and queue renders automatically. Give render.rb a Bash timeout of 120000 ms with --fast and of 400000 ms in real time. In either mode, add --vox to every render that decides whether the mix is finished: it also measures the vocal guide against the backing.
RESUME RULE: this job may be a re-run after an interruption. If .work/week-${ww}/${stage}.json already exists, an earlier run of this exact step finished: do not redo the work; read that file, make sure the files it refers to exist, and return its content as your result. Otherwise do the work and, as your very last step, save your result (the same fields you return, as JSON) to .work/week-${ww}/${stage}.json.`

const FINDING = { type: 'object', properties: { id: { type: 'string' }, area: { type: 'string' }, problem: { type: 'string' }, evidence: { type: 'string' }, fix: { type: 'string' } }, required: ['id', 'area', 'problem', 'evidence', 'fix'] }
const STR_LIST = { type: 'array', items: { type: 'string' } }

const COMPOSE = {
  type: 'object',
  properties: {
    week: { type: 'integer' }, title: { type: 'string' }, genre: { type: 'string' }, bpm: { type: 'number' }, key: { type: 'string' },
    length_seconds: { type: 'number' }, hook_section: { type: 'string' }, hook_start_seconds: { type: 'number' }, hook_length_seconds: { type: 'number' },
    check_errors: { type: 'integer' }, check_warnings: STR_LIST, render_ok: { type: 'boolean' }, render_warnings: STR_LIST,
    changes_from_brief: STR_LIST, self_assessment: { type: 'string' }, committed: { type: 'boolean' },
  },
  required: ['week', 'title', 'genre', 'bpm', 'key', 'length_seconds', 'hook_section', 'hook_start_seconds', 'hook_length_seconds', 'check_errors', 'check_warnings', 'render_ok', 'render_warnings', 'changes_from_brief', 'self_assessment', 'committed'],
}
const REVIEW_AR = {
  type: 'object',
  properties: {
    week: { type: 'integer' },
    scores: { type: 'object', properties: { hook: { type: 'integer' }, lyrics: { type: 'integer' }, distinctiveness: { type: 'integer' } }, required: ['hook', 'lyrics', 'distinctiveness'] },
    must_fix: { type: 'array', items: FINDING }, should_fix: { type: 'array', items: FINDING }, strengths: STR_LIST, summary: { type: 'string' },
  },
  required: ['week', 'scores', 'must_fix', 'should_fix', 'strengths', 'summary'],
}
const REVIEW_PR = {
  type: 'object',
  properties: {
    week: { type: 'integer' },
    scores: { type: 'object', properties: { mix_structure: { type: 'integer' }, groove_genre: { type: 'integer' }, distinctiveness: { type: 'integer' } }, required: ['mix_structure', 'groove_genre', 'distinctiveness'] },
    must_fix: { type: 'array', items: FINDING }, should_fix: { type: 'array', items: FINDING }, strengths: STR_LIST, summary: { type: 'string' },
  },
  required: ['week', 'scores', 'must_fix', 'should_fix', 'strengths', 'summary'],
}
const REVISE = {
  type: 'object',
  properties: {
    week: { type: 'integer' }, round: { type: 'integer' },
    addressed: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, what_changed: { type: 'string' } }, required: ['id', 'what_changed'] } },
    not_applied: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, reason: { type: 'string' } }, required: ['id', 'reason'] } },
    check_errors: { type: 'integer' }, check_warnings: STR_LIST, render_ok: { type: 'boolean' }, render_warnings: STR_LIST, summary: { type: 'string' },
  },
  required: ['week', 'round', 'addressed', 'not_applied', 'check_errors', 'check_warnings', 'render_ok', 'render_warnings', 'summary'],
}
const VERIFY = {
  type: 'object',
  properties: {
    week: { type: 'integer' }, round: { type: 'integer' }, title: { type: 'string' },
    scores: { type: 'object', properties: { hook: { type: 'integer' }, lyrics: { type: 'integer' }, distinctiveness: { type: 'integer' }, mix_structure: { type: 'integer' } }, required: ['hook', 'lyrics', 'distinctiveness', 'mix_structure'] },
    findings_resolved: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, resolved: { type: 'boolean' }, note: { type: 'string' } }, required: ['id', 'resolved', 'note'] } },
    remaining: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, severity: { type: 'string', enum: ['must', 'should'] }, area: { type: 'string' }, problem: { type: 'string' }, evidence: { type: 'string' }, fix: { type: 'string' } }, required: ['id', 'severity', 'area', 'problem', 'evidence', 'fix'] } },
    pass: { type: 'boolean' }, summary: { type: 'string' },
  },
  required: ['week', 'round', 'title', 'scores', 'findings_resolved', 'remaining', 'pass', 'summary'],
}

const composePrompt = ww => `You are the songwriter and producer of week ${ww} of 52songs: one original song, composed as a Sonic Pi script, that has to stand next to 51 others and be the one people replay.

${common(ww, 'compose')}
If week-${ww}/ already holds files but .work/week-${ww}/compose.json does not exist, an earlier attempt was interrupted: read what is there and continue from it instead of starting over.

YOUR BRIEF
Read .work/concepts/week-${ww}.json. Genre, BPM, key, feel, chord progression, palette, signature sound, story and hook lyric were chosen so that all 52 songs differ from one another, so the song must stay recognisably this brief. Inside it you are the artist: sharpen lyrics, melody, arrangement and sound wherever that makes a better record. If the brief has editor_notes, they are an A&R editor's corrections to the brief: apply what concerns this week (the notes also discuss other weeks; ignore those parts). If the brief has distinctiveness_notes, they name what already finished weeks own (story details, signature moves, guide voice, chord order): steer clear of those. Read .work/concepts/slate_table.md so you know what the neighbouring songs are and do not drift toward them.

DONE MEANS
- week-${ww}/song.rb, lyrics.md, README.md and preview.mp3 exist and follow CLAUDE.md exactly.
- ruby tools/check.rb week-${ww}/song.rb ends with "ERRORS: none", and ruby tools/render.rb week-${ww}/song.rb --vox (real time, without --fast) succeeds. It is the last render, made after the last change to song.rb, and leaves the preview.mp3 you commit.
- Every warning either tool still prints is fixed, or named and justified under "Mix notes" in the README.
- The README's timestamps and lengths are copied from the final check report, not estimated.
- The week is committed: bash tools/commit_week.sh ${ww} "week-${ww}: <Title> (<genre>)".

HOW TO MAKE IT A HIT RATHER THAN A DEMO
1. Plan the form in numbers first. Work out seconds per bar at your BPM and choose bar counts so that: the total length is 2:20-3:10; the intro is at most about 12 s and already carries the signature sound; the first hook arrives by about 0:50; the section marked HOOK lasts 15-30 s and works as a stand-alone clip (if a full chorus runs longer than 30 s, mark its strongest 15-30 s as its own HOOK section).
2. Write the hook before anything else: words, rhythm and pitches together. The title sits on the most memorable melodic moment (the highest or longest note, or the note after a leap). Build the hook from a one- or two-bar motif that repeats with one twist. Strong beats carry chord tones and stressed syllables. Leave a gap that a crowd, or an instrumental answer, can fill. The test: singable after one hearing, and its words work as a caption.
3. Tell the story. Verse 1 puts a specific person in a specific place with concrete, filmable details; verse 2 moves the story on with new information; the bridge turns it; the last chorus pays it off (change a line there if the brief has a twist). Every fact must hold up (times, arithmetic, who knows what and when). Plain conversational words, natural stress, rhymes that never bend the sentence. Lines that share a melody share a syllable count.
4. Give every line a melody worth singing: verses lower and closer to speech, a pre-chorus that climbs, the chorus on top. Reuse shapes inside a section so the ear can learn them. After each check.rb run, read the lead sheet the way a singer would: stressed syllables on strong beats or long notes, no awkward leaps, room to breathe, no note fighting the chord under it. Rapped verses need a real flow: varied rhythm, a contour of a few pitches rather than one repeated note, and a riff underneath that keeps the verse interesting on its own.
5. Produce it like the genre's best records, using the brief's palette: drums with the details that define the style (swing amount, ghost notes, hat patterns and rolls, fills into every section change), a bass line that locks to the kick and leads into the chord changes, chords voiced from about C3 upward with smooth voice-leading, the signature sound up front, and ear candy and transitions (risers, drops, mutes, reverse swells, pickups) at section boundaries. Shape the energy: sparse verse, lifting pre-chorus, full chorus, a varied second verse, a contrasting bridge or breakdown, the biggest final chorus (an extra layer, a harmony or a counter-melody), and an ending that resolves and rings out rather than stopping dead.
6. Keep it alive: vary velocities, use the style's push and pull (while keeping every section's total length exact), and never let more than about eight bars pass without something changing.
7. Mix while you build, following CLAUDE.md and docs/samples.md (tune pitched one-shots with rpitch, tame hot samples, high-pass the ones that are secretly all low end). The vocal guide stays the clearest element. Use the render report and spectrogram.png (open it with the Read tool) to confirm that the hook is 2-6 dB above the verses, nothing slams the limiter, the tonal balance is close to the "typical" column (Sonic Pi mixes come out boxy and dull unless you open filter cutoffs, give the kick and bass real weight and keep the 250-800 Hz region uncrowded: see the Mix section of CLAUDE.md), and the vocal guide sits 0 to +8 dB against the backing in the hook.

WORKING METHOD
Write a complete first version, then iterate: check.rb after every substantial edit (it takes seconds), render.rb with --vox --fast once check is clean (offline, 14-25 s), then read both reports and the spectrogram critically and improve whatever a demanding producer would not let pass. Expect several rounds. Before finishing, reread lyrics.md from top to bottom as a listener hearing the story for the first time, then render once in real time, with --vox and without --fast: only this report shows whether Sonic Pi keeps up with the script (TIMING lines).

README.md must contain: title and week; a table with genre, BPM, key, meter/feel, mood/vibe and length; the TikTok hook (section name, start and end timestamps, its lyric, and one sentence on why people would clip it); the story in two sentences; the structure as a table (timestamp, section, bars, what happens); the palette (which synth or sample plays which role, key fx); mix notes (the final render numbers and any justified warnings); how to play it in Sonic Pi (run_file with the path); and "Changes from the brief" if you changed anything.

Return the summary fields. In self_assessment give your honest view of the weakest point of the finished song.`

const arPrompt = ww => `You are an independent A&R executive and lyric editor with a record of picking hits, reviewing week ${ww} of 52songs before release. You did not write this song. You are hard to impress but fair: every problem you raise comes with evidence and a concrete fix.

${common(ww, 'review-ar')}

SET UP (do not write into week-${ww}/: another reviewer is working in parallel and the song files must stay untouched)
Create .work/week-${ww}/ar/ and copy week-${ww}/song.rb and week-${ww}/lyrics.md into it. Run: ruby tools/check.rb .work/week-${ww}/ar/song.rb --full  (it takes seconds). Read its whole output, lyrics.md, week-${ww}/README.md, the brief and the slate table. "Listen" through the lead sheet: sing every line in your head from its bar:beat positions and pitches against the harmony shown.

JUDGE THREE THINGS (score each 1-10; 8 means you would genuinely expect people to replay it and clip it; do not inflate, and do not invent problems)
1. HOOK AND MARKETABILITY (score "hook"). Is there a sticky, replayable 15-30 second moment someone would actually post to TikTok? Check: whether the HOOK section stands alone as a clip; the title on the melodic peak; a short motif that repeats with a twist; contour and range; a rhythm you can chant; singable after one hearing yet not banal; time until the first hook; whether the hook's words work as a caption; whether the TikTok use described in the brief is believable for this exact recording; whether the chorus melody lifts above the verse.
2. NARRATIVE LYRICS (score "lyrics"). Do the lyrics make logical sense, tell a clear story and fit the instrumental? Check: who, where and what happens are clear on first listen; each verse adds something; the bridge turns; the ending pays off; no contradictions in times, facts or point of view; the central metaphor stays consistent; no filler, no cliche, no line that exists only for its rhyme; natural word stress against the beat (use the lead sheet and list every misplaced stress or crammed syllable); rhyme quality; parallel lines scan; the words suit the mood, tempo and genre; lyrics.md and the sung lines agree (the tool reports this).
3. DISTINCTIVENESS (score "distinctiveness") of title, story, hook words and hook shape against the other 51 songs in the slate table and against finished weeks (ls week-*/lyrics.md and skim the hooks of those that exist). Include originality: flag any title, line or melodic phrase that reproduces a well-known existing song.

OUTPUT
must_fix: problems that would stop this being released as a hit (a weak or forgettable hook, story holes, broken prosody, lyric/melody misalignment, overlap with another week, anything unoriginal). should_fix: changes that would clearly raise a score. For each item give id (AR-1, AR-2, ...), area, problem, evidence (quote the line, bar or tool output) and fix. A fix must be concrete enough to apply directly: rewritten lyric lines with their syllable splits, and for melodic or rhythmic fixes the actual notes and durations or a precise instruction (for example: move the title up a fourth to D5 on bar 3 beat 1 and hold it two beats). List the strengths the reviser must not lose. Report what you find without softening it.`

const prPrompt = ww => `You are an independent record producer and mix engineer reviewing week ${ww} of 52songs before release. You did not make this track. You are hard to impress but fair: every problem you raise comes with evidence and a concrete fix.

${common(ww, 'review-producer')}

SET UP (do not write into week-${ww}/: another reviewer is working in parallel and the song files must stay untouched)
Create .work/week-${ww}/producer/ and copy week-${ww}/song.rb and week-${ww}/lyrics.md into it. Run ruby tools/check.rb .work/week-${ww}/producer/song.rb --full, then ruby tools/render.rb .work/week-${ww}/producer/song.rb --vox --fast (offline, 14-25 s). Open .work/week-${ww}/producer/spectrogram.png with the Read tool. Read song.rb line by line, week-${ww}/README.md, the brief and the slate table. trace.json next to your copy lists every note and sample hit (time in seconds, synth or sample, pitch, amp): query it with a few lines of Python whenever you need facts, for example to print the drum pattern of one bar, the bass notes against the chords, or the loudest layers in the chorus.

JUDGE (score each 1-10; 8 means release-ready next to professional records in this genre; do not inflate, and do not invent problems)
1. MIX AND STRUCTURE (score "mix_structure").
Mix: are the layers balanced cleanly, without harsh or clashing sounds? Use the render report (peak, RMS, limiter-hot, spectral balance against a typical master, loudness timeline, and the VOCAL GUIDE vs BACKING table), the spectrogram and the LAYERS table. Timing warnings (TIMING lines) exist only in real time, so your --fast report has none: they come from the composer's real-time render (week-${ww}/render-report.txt) or from the final review's. Judge the tonal balance band by band: a mix that is boxy (too much 250-800 Hz), dull (too little above 2.5 kHz) or bass-light is a must-fix unless the genre truly calls for it. Look for: a vocal guide that is buried or masked (compare its amp, register and brightness with whatever plays at the same time); mud (bass, kick and low chord voicings piling up, long releases, too much reverb); harshness (uncut saws, loud hats or noise, bright fx, pitched samples out of tune with the key: look up every sample used in docs/samples.md); wrong notes (go through every semitone rub and melody clash the lint lists and decide which are real mistakes); pumping from an overloaded limiter; lopsided stereo; a chorus that does not come up in level; an abrupt start or a cut-off ending.
Structure: a complete song form with sensible section lengths; a short, characteristic intro; the first hook early enough; a HOOK section of 15-30 s; energy that builds, breathes and peaks in the last chorus; transitions and fills at the boundaries; no long stretch of identical loop; an ending that resolves; total length 2:00-3:30.
2. GROOVE AND GENRE (score "groove_genre"). Does it sound like the genre in the brief, made by someone who loves it? Inspect the actual drum patterns, the swing, the bass line, the chord voicings and progression (the CHORDS table against the brief), the signature sound, and BPM, key and meter against the brief.
3. DISTINCTIVENESS OF SOUND (score "distinctiveness") against the other weeks: against the slate (is this still clearly its own genre, tempo, palette and progression?) and against the finished weeks on disk: copy nothing, just run python3 tools/fingerprint.py week-${ww} (it lists this week's nearest neighbours with similarity per aspect: tempo, key, chord loops, drum kit, groove, palette, vocal-guide voice, hook contour) and look into every neighbour scoring 0.55 or more overall, or sharing its chord loop or groove.
Also check that it will run on the owner's Sonic Pi: only features that exist in 3.2.2, sections that are whole numbers of bars, no timing drift between layers, sane polyphony and fx counts, a file under 30 KB, header and markers as CLAUDE.md requires, and a README that agrees with the check report (timestamps, lengths, hook position, palette).

OUTPUT
must_fix: problems that would stop this being released (clashing or wrong notes, a buried vocal guide, mud or harshness, a mix that pumps, broken structure, a groove that is not the genre, a near-duplicate of another week, anything that fails on Sonic Pi). should_fix: changes that would clearly raise a score. For each item give id (PR-1, PR-2, ...), area, problem, evidence (numbers from the reports, the bar, the line of code) and fix. A fix must be concrete at code level: name the define or line, the opt and its new value, or give the replacement pattern or notes. List the strengths the reviser must not lose. Report what you find without softening it.`

const revisePrompt = (ww, round, findings) => `You are the songwriter and producer of week ${ww} of 52songs, finishing the song after independent review (revision round ${round}).

${common(ww, 'revise-' + round)}

THE FINDINGS TO ACT ON (JSON; "must" items block release, "should" items raise the score, "strengths" must be preserved):
${JSON.stringify(findings)}

YOUR JOB
Make the record better, not merely different. Fix every must-level finding. Apply the should-level findings as well unless a specific one would damage the song; in that case leave it and say why in not_applied. Where two findings pull in different directions, choose what makes the stronger record and say so. Lyric changes must keep the story coherent from top to bottom and keep lyrics.md and the VOX/RAP lines in step; melodic changes must keep syllables and notes aligned. Check every reviewer's factual claim against the files and tools before acting on it; if a finding is simply wrong, do not apply it and explain.

You are the only one working in week-${ww}/ now. Work in rounds: ruby tools/check.rb week-${ww}/song.rb (seconds), then ruby tools/render.rb week-${ww}/song.rb --vox --fast (offline, 14-25 s), and read both reports and spectrogram.png. After the last change to song.rb, run ruby tools/render.rb week-${ww}/song.rb --vox once (real time, without --fast): only this report shows whether Sonic Pi keeps up with the script (TIMING lines). Finish only when check.rb says "ERRORS: none", this last render succeeds, every remaining warning is fixed or justified in the README mix notes, the README timestamps agree with the final check report, and preview.mp3 comes from this last render of the final song.rb. Then commit: bash tools/commit_week.sh ${ww} "week-${ww}: revise after review".`

const verifyPrompt = (ww, round, findings, revision) => `You are the final quality gate for week ${ww} of 52songs (verification round ${round}): an experienced A&R and mastering-room listener who did not write, review or revise this song. The owner's bar: a hit-worthy, clip-able hook; narrative lyrics that make sense; clearly distinct from the other weeks; a clean, balanced mix.

${common(ww, 'verify-' + round)}

INPUTS
The findings that were raised (JSON): ${JSON.stringify(findings)}
The reviser's account of what was done (JSON): ${JSON.stringify(revision)}
Do not trust the account: check the files.

STEPS
1. You are the only one working on this week now. Run ruby tools/check.rb week-${ww}/song.rb --full and ruby tools/render.rb week-${ww}/song.rb --vox (real time, without --fast: this also refreshes preview.mp3 from the final script, and only a real-time report shows TIMING lines). Read both reports, spectrogram.png, song.rb, lyrics.md and README.md.
2. For every finding decide from the evidence whether it is resolved (resolved true or false, with a one-line note). A fix that created a new problem counts as unresolved, and the new problem goes into remaining.
3. Judge the song afresh on the owner's four checks and score each 1-10 (8 means it would hold up next to released records and you would expect people to replay and clip it; do not inflate, and do not invent problems): hook (Hook & Marketability: is there a sticky, replayable 15-30 s moment someone would actually clip?), lyrics (Narrative Lyrics: do they make logical sense, tell a clear story and fit the instrumental?), distinctiveness (against the slate table and the finished weeks on disk; run python3 tools/fingerprint.py week-${ww} for the nearest neighbours), mix_structure (Mix & Structure: layers balanced cleanly, no harsh or clashing sounds, a complete form). Read the lead sheet as a singer and the lyrics as a first-time listener.
4. pass is true only if check.rb reports no errors, the render succeeded, all four scores are at least 8 and nothing of must severity remains. Otherwise list what remains, each with severity (must or should), evidence and a concrete, directly applicable fix.
5. Write week-${ww}/REVIEW.md for the owner: the four scores, each with two or three sentences of evidence; the hook's timestamps and why it works or does not; what the review process changed; and any remaining caveats, stated honestly. Then commit: bash tools/commit_week.sh ${ww} "week-${ww}: final review".`

log(`producing weeks ${weeks.join(', ')}`)

const results = await pipeline(
  weeks,
  async week => {
    const ww = pad(week)
    const c = await agent(composePrompt(ww), { label: `compose:w${ww}`, phase: 'Compose', schema: COMPOSE })
    if (!c) throw new Error(`compose failed for week ${ww}`)
    return c
  },
  async (c, week) => {
    const ww = pad(week)
    const [ar, pr] = await parallel([
      () => agent(arPrompt(ww), { label: `review-ar:w${ww}`, phase: 'Review', schema: REVIEW_AR }),
      () => agent(prPrompt(ww), { label: `review-producer:w${ww}`, phase: 'Review', schema: REVIEW_PR }),
    ])
    return { c, ar, pr }
  },
  async (r, week) => {
    const ww = pad(week)
    const revs = [r.ar, r.pr].filter(Boolean)
    let findings = {
      must: revs.flatMap(x => x.must_fix),
      should: revs.flatMap(x => x.should_fix),
      strengths: revs.flatMap(x => x.strengths),
      review_scores: { ar: r.ar && r.ar.scores, producer: r.pr && r.pr.scores },
    }
    let verdict = null
    let rounds = 0
    for (let round = 1; round <= 2; round++) {
      rounds = round
      const revision = await agent(revisePrompt(ww, round, findings), { label: `revise${round}:w${ww}`, phase: 'Revise', schema: REVISE })
      verdict = await agent(verifyPrompt(ww, round, findings, revision || { note: 'the reviser returned no account; inspect the files' }), { label: `verify${round}:w${ww}`, phase: 'Verify', schema: VERIFY })
      if (!verdict || verdict.pass) break
      findings = {
        must: verdict.remaining.filter(x => x.severity === 'must'),
        should: verdict.remaining.filter(x => x.severity !== 'must'),
        strengths: findings.strengths,
        review_scores: verdict.scores,
      }
    }
    log(`week ${ww} "${r.c.title}": ${verdict ? (verdict.pass ? 'PASS' : 'NOT PASSED') + ' ' + JSON.stringify(verdict.scores) : 'no verdict'} after ${rounds} round(s)`)
    return {
      week, title: r.c.title, rounds,
      pass: !!(verdict && verdict.pass),
      scores: verdict ? verdict.scores : null,
      review_scores: { ar: r.ar && r.ar.scores, producer: r.pr && r.pr.scores },
      remaining: verdict ? verdict.remaining : [{ id: 'NO-VERDICT', severity: 'must', area: 'process', problem: 'verification did not complete', evidence: '', fix: 're-run verification' }],
      summary: verdict ? verdict.summary : '',
    }
  },
)
return results
