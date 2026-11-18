// Original vector artwork: broad, simplified muscle compartments inspired by the reference.
// Mirrored geometry keeps the anatomy proportional and each region independently selectable.
type Region = { muscle: string; d: string; mirror?: boolean };
const pair = (muscle: string, d: string): Region[] => [
  { muscle, d },
  { muscle, d, mirror: true },
];
const base =
  "M156 66L152 83Q142 89 122 92Q100 91 90 111Q83 126 87 145Q82 165 73 188Q61 212 53 239L48 250Q37 254 33 266Q29 276 36 280Q43 283 52 274L61 263L65 248Q83 229 96 202Q108 184 116 157Q120 185 132 213L131 238Q117 260 117 290Q116 323 130 352L133 364Q122 386 128 415L135 469L133 485Q121 493 119 501Q117 508 127 510L147 508Q154 507 153 499L151 483L153 465Q164 433 160 409L155 369Q164 345 168 312L170 285L170 66Z";
const head =
  "M150 28Q149 10 168 8Q187 7 191 25L191 43Q188 58 180 65L170 71L160 65Q151 55 149 42Z";
const lowerFront = [
  ...pair(
    "quads",
    "M132 239Q143 245 151 259Q146 293 134 334Q123 317 121 291Q120 262 132 239Z M154 262L167 274Q166 309 157 336Q151 353 141 351L136 339Q150 299 154 262Z",
  ),
  ...pair(
    "calves",
    "M132 368Q140 372 145 366L143 407L139 460Q131 431 129 411Q123 387 132 368Z M149 367L154 370Q163 392 156 421L146 462L147 409Z",
  ),
];
const arms = [
  ...pair(
    "biceps",
    "M88 143Q102 140 114 145Q112 165 102 184Q94 198 82 194Q76 185 81 169Z",
  ),
  ...pair(
    "forearms",
    "M79 198Q88 204 98 195Q89 219 72 239L61 250L54 242Q60 216 70 204Z",
  ),
];
export const muscleIllustration = {
  front: {
    base,
    head,
    regions: [
      ...pair("neck", "M156 68L168 77L168 96Q160 91 151 88Z"),
      ...pair(
        "shoulders",
        "M122 94Q103 90 93 107Q85 120 88 140Q101 143 113 133L134 111Z",
      ),
      ...pair(
        "chest",
        "M139 101Q157 95 168 106L168 137Q166 154 149 158Q129 159 114 139Q118 120 139 101Z",
      ),
      ...arms,
      ...pair(
        "abs",
        "M150 165Q158 158 168 162L168 180Q160 184 149 178Z M149 184Q159 188 168 184L168 201Q158 205 150 199Z M150 205Q159 209 168 205L168 224Q159 224 151 218Z M152 224Q160 230 168 228L168 253Q157 244 152 231Z",
      ),
      ...pair(
        "obliques",
        "M119 153L143 165L146 203L152 237L135 225Q132 204 123 182Z",
      ),
      ...lowerFront,
    ],
    detail:
      "M134 249Q135 278 128 305M155 275Q156 306 145 337M90 153Q86 175 86 185M75 211L61 239",
  },
  back: {
    base,
    head,
    regions: [
      ...pair("neck", "M156 68L168 73L168 95L152 87Z"),
      ...pair("back", "M151 91L168 100L168 157L146 130L128 107Z"),
      ...pair(
        "shoulders",
        "M122 94Q102 91 93 108Q85 123 88 141Q102 143 114 132L135 115Z",
      ),
      ...pair(
        "back",
        "M127 132L146 140L166 162L164 219L146 234Q139 213 134 185Z",
      ),
      ...pair(
        "triceps",
        "M89 145Q102 141 115 145Q109 170 100 186Q92 199 81 194Q77 184 82 168Z",
      ),
      ...pair(
        "forearms",
        "M79 198Q88 204 98 195Q89 219 72 239L61 250L54 242Q60 216 70 204Z",
      ),
      ...pair(
        "glutes",
        "M137 235Q151 227 168 233L168 272Q149 287 123 275Q122 252 137 235Z",
      ),
      ...pair(
        "hamstrings",
        "M122 281Q141 291 165 279L162 314L153 346Q147 357 137 350Q121 323 122 281Z",
      ),
      ...pair(
        "calves",
        "M133 368Q141 372 147 366Q159 378 157 399Q156 424 142 447Q130 427 128 405Q123 384 133 368Z",
      ),
    ],
    detail:
      "M137 148L157 168M130 289Q133 315 143 340M137 377L141 420M96 152L88 185",
  },
};
