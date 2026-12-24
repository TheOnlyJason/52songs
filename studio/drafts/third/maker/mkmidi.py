# a small MIDI file: four chords, one track
import struct
def var(n):
    out=[n&127]; n>>=7
    while n: out.append((n&127)|128); n>>=7
    return bytes(reversed(out))
ev=b'\x00\xff\x51\x03'+(60000000//100).to_bytes(3,'big')
for c in [(57,60,64),(53,57,60),(60,64,67),(55,59,62)]:
    for i,m in enumerate(c): ev+=var(0)+bytes([0x90,m,90])
    for i,m in enumerate(c): ev+=var(1920 if i==0 else 0)+bytes([0x80,m,0])
ev+=b'\x00\xff\x2f\x00'
open('snd/chords.mid','wb').write(b'MThd'+struct.pack('>IHHH',6,0,1,480)+b'MTrk'+struct.pack('>I',len(ev))+ev)
