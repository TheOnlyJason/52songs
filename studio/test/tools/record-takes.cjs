// node studio/test/tools/record-takes.cjs   the other half of record-mic.cjs, apart so that both can run beside each other
require('./record-mic.cjs').run(['takes', 'safe']);
