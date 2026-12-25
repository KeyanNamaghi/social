import type { ReactNode } from "react"
import type { PictureId } from "@/lib/game/pictures"

const LINE = "#0c2b20"

const Eyes = ({ y, gap = 7, x = 32, r = 2.4 }: { y: number; gap?: number; x?: number; r?: number }) => (
  <g fill={LINE} stroke="none"><circle cx={x - gap} cy={y} r={r} /><circle cx={x + gap} cy={y} r={r} /></g>
)
/** For dark faces, where plain dots would vanish. */
const WideEyes = ({ y, gap = 7 }: { y: number; gap?: number }) => (
  <><g fill="#fff" stroke="none"><circle cx={32 - gap} cy={y} r="4.6" /><circle cx={32 + gap} cy={y} r="4.6" /></g><Eyes y={y} gap={gap} /></>
)
const Smile = ({ y, w = 5, x = 32, color = LINE }: { y: number; w?: number; x?: number; color?: string }) => (
  <path d={`M${x - w} ${y}q${w} ${w} ${w * 2} 0`} fill="none" stroke={color} />
)
const Cheeks = ({ y, gap = 12 }: { y: number; gap?: number }) => (
  <g fill="#ef8a80" stroke="none" opacity="0.75"><circle cx={32 - gap} cy={y} r="3" /><circle cx={32 + gap} cy={y} r="3" /></g>
)

const SPIKES = Array.from({ length: 30 }, (_, i) => {
  const angle = (i / 30) * Math.PI * 2
  const r = i % 2 ? 20 : 27
  return `${(32 + Math.sin(angle) * r).toFixed(1)},${(33 - Math.cos(angle) * r).toFixed(1)}`
}).join(" ")

const PETALS = [0, 60, 120, 180, 240, 300]
const WOOL = Array.from({ length: 9 }, (_, i) => {
  const angle = (i / 9) * Math.PI * 2
  return [(32 + Math.sin(angle) * 17).toFixed(1), (32 - Math.cos(angle) * 17).toFixed(1)]
})

const ART: Record<PictureId, ReactNode> = {
  santa: (
    <>
      <circle cx="32" cy="36" r="17" fill="#f6c9a4" />
      <path d="M14 36Q12 60 32 60Q52 60 50 36Q45 44 32 42Q19 44 14 36Z" fill="#fff" />
      <path d="M15 26Q18 6 38 7Q53 9 55 24L46 26Z" fill="#d63a38" />
      <rect x="11" y="22" width="40" height="8" rx="4" fill="#fff" />
      <circle cx="55" cy="26" r="5" fill="#fff" />
      <Eyes y={35} /><circle cx="32" cy="40" r="3.6" fill="#ef8a80" /><Smile y={48} w={4} />
    </>
  ),
  reindeer: (
    <>
      <path d="M23 20V5M23 13L14 7M41 20V5M41 13L50 7" fill="none" stroke="#5b3a1e" strokeWidth="4" />
      <ellipse cx="13" cy="27" rx="7" ry="4" fill="#b07a4a" transform="rotate(20 13 27)" />
      <ellipse cx="51" cy="27" rx="7" ry="4" fill="#b07a4a" transform="rotate(-20 51 27)" />
      <ellipse cx="32" cy="37" rx="16" ry="21" fill="#b07a4a" />
      <ellipse cx="32" cy="48" rx="12" ry="9" fill="#ecd0ae" />
      <Eyes y={32} /><circle cx="32" cy="44" r="5.5" fill="#e0342f" /><Smile y={52} w={3.5} />
    </>
  ),
  snowman: (
    <>
      <circle cx="32" cy="39" r="20" fill="#fff" />
      <rect x="20" y="5" width="24" height="17" rx="2" fill="#33404d" />
      <path d="M20 17H44" stroke="#d63a38" strokeWidth="5" strokeLinecap="butt" />
      <rect x="13" y="19" width="38" height="5" rx="2.5" fill="#33404d" />
      <Eyes y={34} /><path d="M31 38L48 43L31 45Z" fill="#f08c1a" /><Smile y={50} w={6} />
    </>
  ),
  pudding: (
    <>
      <circle cx="32" cy="39" r="21" fill="#7a4828" />
      <path d="M11 38Q12 18 32 18Q52 18 53 38Q49 45 45 39Q41 34 37 42Q32 49 27 42Q23 34 19 39Q15 45 11 38Z" fill="#fff6e3" />
      <ellipse cx="24" cy="13" rx="9" ry="4.5" fill="#2f8a4e" transform="rotate(22 24 13)" />
      <ellipse cx="40" cy="13" rx="9" ry="4.5" fill="#2f8a4e" transform="rotate(-22 40 13)" />
      <circle cx="32" cy="15" r="4.5" fill="#e0342f" />
      <Eyes y={30} /><Smile y={34} w={4} />
    </>
  ),
  elf: (
    <>
      <path d="M17 34L2 27L16 44ZM47 34L62 27L48 44Z" fill="#f6c9a4" />
      <circle cx="32" cy="39" r="18" fill="#f6c9a4" />
      <path d="M14 30Q20 5 50 7Q44 16 50 30Z" fill="#2f8a4e" />
      <rect x="11" y="26" width="42" height="7" rx="3.5" fill="#d63a38" />
      <circle cx="51" cy="8" r="4.5" fill="#f2c81e" />
      <Eyes y={40} /><Cheeks y={46} /><Smile y={48} />
    </>
  ),
  penguin: (
    <>
      <ellipse cx="32" cy="40" rx="21" ry="23" fill="#33465c" />
      <g fill="#fff" stroke="none"><circle cx="25" cy="37" r="9" /><circle cx="39" cy="37" r="9" /><ellipse cx="32" cy="52" rx="14" ry="11" /></g>
      <path d="M16 22Q20 5 44 7L48 22Z" fill="#d63a38" />
      <rect x="12" y="18" width="40" height="7" rx="3.5" fill="#fff" />
      <circle cx="46" cy="8" r="4.5" fill="#fff" />
      <Eyes y={36} /><path d="M27 41H37L32 48Z" fill="#f08c1a" />
    </>
  ),
  gingerbread: (
    <>
      <circle cx="32" cy="33" r="23" fill="#c98345" />
      <path d="M14 23q4-5 7.5 0t7.5 0t7.5 0t7.5 0t6 0" fill="none" stroke="#fff" strokeWidth="3" />
      <Eyes y={33} gap={8} r={3} /><Cheeks y={40} gap={14} />
      <path d="M25 40q7 7 14 0" fill="none" stroke="#fff" strokeWidth="3" />
      <path d="M32 54L22 49V60ZM32 54L42 49V60Z" fill="#d63a38" />
    </>
  ),
  sprout: (
    <>
      <circle cx="32" cy="35" r="23" fill="#8fc052" />
      <path d="M32 13V25M32 19L25 14M32 19L39 14" fill="none" stroke="#d9efb0" />
      <path d="M32 58Q6 55 10 27Q26 36 32 58ZM32 58Q58 55 54 27Q38 36 32 58Z" fill="#b5dc7d" />
      <Eyes y={31} /><Smile y={37} w={4} />
    </>
  ),
  robin: (
    <>
      <path d="M12 42L4 54L18 52ZM52 42L60 54L46 52Z" fill="#7a5a3c" />
      <circle cx="32" cy="35" r="22" fill="#94704c" />
      <path d="M13 38Q20 26 32 34Q44 26 51 38Q50 57 32 57Q14 57 13 38Z" fill="#e8583c" />
      <WideEyes y={29} gap={9} /><path d="M27 33H37L32 41Z" fill="#f2c81e" />
    </>
  ),
  tree: (
    <>
      <rect x="27" y="52" width="10" height="9" fill="#7a4828" />
      <path d="M32 9L45 25H40L51 39H45L55 54H9L19 39H13L24 25H19Z" fill="#2f8a4e" />
      <path d="M32 2L34.5 8L41 8.5L36 12.5L37.5 19L32 15.5L26.5 19L28 12.5L23 8.5L29.5 8Z" fill="#f2c81e" />
      <circle cx="17" cy="50" r="3" fill="#e0342f" /><circle cx="47" cy="50" r="3" fill="#8fd3f0" /><circle cx="39" cy="28" r="3" fill="#e0342f" />
      <WideEyes y={37} /><Smile y={45} color="#fff" />
    </>
  ),
  troll: (
    <>
      <path d="M17 20L12 6L28 13ZM47 20L52 6L36 13Z" fill="#aab8ec" />
      <path d="M32 11Q54 11 54 36Q54 60 32 60Q10 60 10 36Q10 11 32 11Z" fill="#c9d3f7" />
      <path d="M26 12L24 4M32 11V2M38 12L40 4" fill="none" />
      <ellipse cx="32" cy="42" rx="14" ry="10" fill="#e6ebff" />
      <Eyes y={27} gap={8} r={3} /><Cheeks y={33} gap={17} />
      <g fill={LINE} stroke="none"><circle cx="27" cy="39" r="1.5" /><circle cx="37" cy="39" r="1.5" /></g>
      <Smile y={45} w={5} />
    </>
  ),
  wanderer: (
    <>
      <path d="M12 26Q12 48 32 59Q52 48 52 26Z" fill="#ee8a3c" />
      <path d="M12 35Q24 38 32 59Q13 51 12 35ZM52 35Q40 38 32 59Q51 51 52 35Z" fill="#fff" />
      <path d="M19 23Q20 5 33 5Q45 6 46 23Z" fill="#6f7d3c" />
      <path d="M19 19H46" stroke="#f2c81e" strokeWidth="4" strokeLinecap="butt" />
      <ellipse cx="32" cy="24" rx="28" ry="5" fill="#6f7d3c" />
      <circle cx="44" cy="17" r="4" fill="#fff" /><circle cx="44" cy="17" r="1.2" fill="#f2c81e" stroke="none" />
      <Eyes y={37} gap={8} r={2.8} /><ellipse cx="32" cy="55" rx="4" ry="3.2" fill={LINE} />
    </>
  ),
  toadstool: (
    <>
      <path d="M20 34Q16 60 32 60Q48 60 44 34Z" fill="#fff1d6" />
      <path d="M6 35Q6 7 32 7Q58 7 58 35Q32 43 6 35Z" fill="#dc4540" />
      <g fill="#fff" stroke="none"><circle cx="32" cy="16" r="5" /><circle cx="17" cy="26" r="4.5" /><circle cx="47" cy="26" r="4.5" /><circle cx="32" cy="31" r="3" /></g>
      <Eyes y={46} gap={6} /><path d="M22 41L29 43.5M42 41L35 43.5M28 54q4-4 8 0" fill="none" />
    </>
  ),
  ghost: (
    <>
      <path d="M13 59V29Q13 6 31 6Q49 6 49 29V59L43 53L37 59L31 53L25 59L19 53Z" fill="#fff" />
      <g fill={LINE} stroke="none"><ellipse cx="25" cy="27" rx="3" ry="4.5" /><ellipse cx="37" cy="27" rx="3" ry="4.5" /><ellipse cx="31" cy="36" rx="2.5" ry="3" /></g>
      <path d="M49 41V35Q53 31 57 35V41" fill="none" /><rect x="46" y="41" width="14" height="14" rx="3" fill="#ffd84d" />
    </>
  ),
  monster: (
    <>
      <path d="M19 22L9 19L16 30L7 33L16 40L8 46L17 49Z" fill="#f2c81e" />
      <path d="M16 60V30Q16 9 36 9Q57 9 57 25Q57 38 40 38V60Z" fill="#4fae90" />
      <circle cx="34" cy="20" r="6" fill="#fff" /><circle cx="36" cy="20" r="2.6" fill={LINE} stroke="none" />
      <circle cx="51" cy="20" r="1.6" fill={LINE} stroke="none" /><path d="M40 30Q48 32 54 28" fill="none" />
      <path d="M1 53q5-6 10.5 0t10.5 0t10.5 0t10.5 0t10.5 0t10.5 0V66H1Z" fill="#5aa9dd" />
    </>
  ),
  hedgehog: (
    <>
      <polygon points={SPIKES} fill="#8a6242" />
      <circle cx="17" cy="25" r="5" fill="#e8c9a0" /><circle cx="47" cy="25" r="5" fill="#e8c9a0" />
      <path d="M32 26Q38 20 45 28Q52 48 32 54Q12 48 19 28Q26 20 32 26Z" fill="#f7e2c2" />
      <Eyes y={35} /><Cheeks y={41} gap={11} /><ellipse cx="32" cy="42" rx="4" ry="3.2" fill={LINE} /><Smile y={47} w={3.5} />
    </>
  ),
  moon: (
    <>
      <circle cx="32" cy="32" r="24" fill="#ffe693" />
      <g fill="#f2cf62" stroke="none"><circle cx="19" cy="22" r="4" /><circle cx="46" cy="44" r="5" /><circle cx="24" cy="49" r="3" /></g>
      <path d="M26 15Q36 -2 57 8Q48 12 51 25Q38 14 26 15Z" fill="#5b6fc4" /><circle cx="57" cy="9" r="4" fill="#fff" />
      <path d="M19 33q4 4 8 0M36 33q4 4 8 0" fill="none" /><Cheeks y={40} gap={15} /><circle cx="32" cy="44" r="3" fill={LINE} />
    </>
  ),
  lighthouse: (
    <>
      <path d="M38 19L66 8V32ZM26 19L-2 8V32Z" fill="#fff3b0" stroke="none" />
      <path d="M25 26H39L43 60H21Z" fill="#fff" /><path d="M24 35H40L41 43H23Z" fill="#dc4540" />
      <rect x="26" y="14" width="12" height="11" fill="#ffd84d" /><path d="M22 14L32 4L42 14Z" fill="#dc4540" /><path d="M22 26H42" />
      <Eyes y={30.5} gap={3.5} r={1.6} />
      <path d="M1 54q5-6 10.5 0t10.5 0t10.5 0t10.5 0t10.5 0t10.5 0V66H1Z" fill="#5aa9dd" />
    </>
  ),
  dragon: (
    <>
      <path d="M18 22L9 5L27 14ZM46 22L55 5L37 14Z" fill="#f2c81e" />
      <path d="M13 34L2 27L4 38L1 45L14 44ZM51 34L62 27L60 38L63 45L50 44Z" fill="#a82323" />
      <path d="M32 10Q53 10 52 32Q51 40 46 44Q46 60 32 60Q18 60 18 44Q13 40 12 32Q11 10 32 10Z" fill="#dc3a35" />
      <path d="M27 11L32 2L37 11Z" fill="#f2c81e" />
      <WideEyes y={29} gap={9} />
      <g fill={LINE} stroke="none"><circle cx="27" cy="45" r="2" /><circle cx="37" cy="45" r="2" /></g>
      <Smile y={51} w={6} /><path d="M27 53.5L29 57L31 55" fill="#fff" strokeWidth="1.5" />
    </>
  ),
  sheep: (
    <>
      <g fill="#fff">{WOOL.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="10" />)}</g>
      <circle cx="32" cy="32" r="17" fill="#fff" stroke="none" />
      <ellipse cx="13" cy="35" rx="8" ry="4.5" fill="#4a4a52" transform="rotate(-18 13 35)" />
      <ellipse cx="51" cy="35" rx="8" ry="4.5" fill="#4a4a52" transform="rotate(18 51 35)" />
      <path d="M20 30Q32 20 44 30Q46 57 32 58Q18 57 20 30Z" fill="#4a4a52" />
      <path d="M20 29Q19 18 32 18Q45 18 44 29Q38 34 32 29Q26 34 20 29Z" fill="#fff" />
      <WideEyes y={39} /><Smile y={50} w={4} color="#fff" />
    </>
  ),
  daffodil: (
    <>
      <g fill="#ffe14d">{PETALS.map((turn) => <path key={turn} d="M32 32Q17 18 32 1Q47 18 32 32Z" transform={`rotate(${turn} 32 32)`} />)}</g>
      <circle cx="32" cy="32" r="14" fill="#f59a23" />
      <circle cx="32" cy="32" r="10.5" fill="#ffb84a" stroke="none" />
      <Eyes y={30} gap={5} /><Smile y={34} w={4} />
    </>
  ),
  leek: (
    <>
      <path d="M26 30L10 8L20 9L23 2L32 24L41 2L44 9L54 8L38 30Z" fill="#3f9a52" />
      <path d="M23 27Q32 20 41 27V52Q41 57 32 57Q23 57 23 52Z" fill="#f4f8e4" />
      <path d="M23 27Q32 20 41 27V34Q32 39 23 34Z" fill="#a9d67c" />
      <path d="M27 57L25 62M32 57V63M37 57L39 62" fill="none" />
      <Eyes y={42} gap={5} /><Smile y={46} w={4} />
    </>
  ),
  corgi: (
    <>
      <path d="M14 30L8 3L29 16ZM50 30L56 3L35 16Z" fill="#e8964a" />
      <path d="M16 22L13 11L23 17ZM48 22L51 11L41 17Z" fill="#f7c9b0" stroke="none" />
      <path d="M32 13Q54 13 55 36Q54 53 32 59Q10 53 9 36Q10 13 32 13Z" fill="#e8964a" />
      <path d="M32 14Q36 26 40 32Q50 42 43 52Q38 57 32 59Q26 57 21 52Q14 42 24 32Q28 26 32 14Z" fill="#fff" stroke="none" />
      <path d="M28 49H36V54Q36 58.5 32 58.5Q28 58.5 28 54Z" fill="#ef8a80" />
      <path d="M22 45Q27 52 32 47Q37 52 42 45" fill="none" />
      <Eyes y={32} gap={10} r={3} /><ellipse cx="32" cy="42" rx="5" ry="3.8" fill={LINE} />
    </>
  ),
  lady: (
    <>
      <path d="M12 60Q12 47 32 47Q52 47 52 60V66H12Z" fill="#d63a38" />
      <path d="M15 30Q11 50 20 54H44Q53 50 49 30Z" fill="#8a5a3b" />
      <circle cx="32" cy="38" r="14.5" fill="#f6c9a4" />
      <path d="M17 32Q32 19 47 32L46 26H18Z" fill="#fff" />
      <path d="M22 24L25 1H39L42 24Z" fill="#2c3036" /><path d="M23 19H41" stroke="#d8b45a" strokeWidth="3" strokeLinecap="butt" />
      <ellipse cx="32" cy="25" rx="23" ry="4" fill="#2c3036" />
      <Eyes y={37} gap={6} /><Cheeks y={43} gap={9} /><Smile y={44} w={4} />
    </>
  ),
  duck: (
    <>
      <path d="M7 38Q4 28 13 32Q20 38 28 35L47 34Q58 38 54 48Q50 58 32 58Q10 58 7 38Z" fill="#ffd93d" />
      <circle cx="36" cy="23" r="16" fill="#ffd93d" />
      <path d="M49 21Q60 19 62 25Q58 31 48 29Z" fill="#f08c1a" />
      <path d="M20 43Q30 39 38 44Q34 53 25 51Q20 49 20 43Z" fill="#ffc21a" />
      <circle cx="41" cy="19" r="3" fill={LINE} stroke="none" /><circle cx="42" cy="18" r="1" fill="#fff" stroke="none" />
      <path d="M1 57q5-5 10.5 0t10.5 0t10.5 0t10.5 0t10.5 0t10.5 0V66H1Z" fill="#5aa9dd" />
    </>
  ),
  avocado: (
    <>
      <path d="M32 3Q43 3 46 20Q54 32 54 41Q54 61 32 61Q10 61 10 41Q10 32 18 20Q21 3 32 3Z" fill="#4c7a34" />
      <path d="M32 9Q39 9 41 23Q48 33 48 41Q48 55 32 55Q16 55 16 41Q16 33 23 23Q25 9 32 9Z" fill="#e2ef9f" stroke="none" />
      <circle cx="32" cy="43" r="9.5" fill="#8f5a35" /><path d="M27 40Q28 37 31 36.5" fill="none" stroke="#d9a67d" />
      <Eyes y={23} gap={5} /><Smile y={27} w={3.5} />
    </>
  ),
  alien: (
    <>
      <path d="M25 13L22 6M39 13L42 6" fill="none" /><circle cx="22" cy="5" r="3" fill="#f3a9cf" /><circle cx="42" cy="5" r="3" fill="#f3a9cf" />
      <path d="M32 9Q56 9 55 31Q53 47 32 61Q11 47 9 31Q8 9 32 9Z" fill="#8edb5a" />
      <ellipse cx="21" cy="33" rx="6" ry="9" fill={LINE} transform="rotate(-28 21 33)" /><ellipse cx="43" cy="33" rx="6" ry="9" fill={LINE} transform="rotate(28 43 33)" />
      <g fill="#fff" stroke="none"><circle cx="20" cy="29" r="2" /><circle cx="42" cy="29" r="2" /></g>
      <Smile y={48} w={4} />
    </>
  ),
  disco: (
    <>
      <path d="M32 11V0" fill="none" /><circle cx="32" cy="35" r="24" fill="#c5cfe6" />
      <g stroke="none"><path d="M20 23H31V31H18Z" fill="#fff" /><path d="M44 31H55L52 23H42Z" fill="#f3a9cf" /><path d="M9 39H19L21 47H12Z" fill="#8fd3f0" /><path d="M32 47H43L40 55H32Z" fill="#ffe14d" /></g>
      <path d="M12 23H52M8 31H56M8 39H56M12 47H52M32 11V59M32 11Q8 35 32 59M32 11Q56 35 32 59" fill="none" strokeWidth="1.2" />
      <path d="M13 29H51L49 36Q48 40 42 40Q35 40 34 33H30Q29 40 22 40Q16 40 15 36Z" fill={LINE} /><path d="M24 47q8 7 16 0" fill="none" strokeWidth="3" />
    </>
  ),
  cactus: (
    <>
      <path d="M22 38H15Q8 38 8 30V24Q8 20 11.5 20Q15 20 15 24V30H22ZM42 34H49V26Q49 22 52.5 22Q56 22 56 26V33Q56 42 48 42H42Z" fill="#46a05a" />
      <path d="M21 49V20Q21 7 32 7Q43 7 43 20V49Z" fill="#57b56b" />
      <circle cx="27" cy="8" r="4" fill="#f3a9cf" /><circle cx="36" cy="8" r="4" fill="#f3a9cf" /><circle cx="31.5" cy="5" r="4" fill="#f58ac0" />
      <path d="M17 47H47L43 62H21Z" fill="#d9703c" />
      <path d="M26 17V20M38 17V20M32 40V43" fill="none" /><Eyes y={27} gap={5} /><Cheeks y={32} gap={7.5} /><Smile y={32} w={3.5} />
    </>
  ),
  cat: (
    <>
      <path d="M11 34L10 6L28 17ZM53 34L54 6L36 17Z" fill="#5a5f6e" /><path d="M15 21L14.5 13L21 17ZM49 21L49.5 13L43 17Z" fill="#f3a9cf" stroke="none" />
      <path d="M32 14Q55 14 55 37Q55 58 32 58Q9 58 9 37Q9 14 32 14Z" fill="#5a5f6e" />
      <path d="M9 27H55L53 36Q51 41 44 41Q36 41 34 32H30Q28 41 20 41Q13 41 11 36Z" fill="#14181f" /><path d="M16 31L21 37M41 31L46 37" stroke="#8fd3f0" />
      <path d="M29 43H35L32 46.5Z" fill="#f3a9cf" /><path d="M32 47Q28 53 24 49M32 47Q36 53 40 49" fill="none" stroke="#fff" />
      <path d="M17 46L5 44M17 50L6 53M47 46L59 44M47 50L58 53" fill="none" />
    </>
  ),
}

export function Picture({ id }: { id: PictureId }) {
  return (
    <svg viewBox="0 0 64 64" className="size-full p-[4%]" stroke={LINE} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{ART[id]}</svg>
  )
}
