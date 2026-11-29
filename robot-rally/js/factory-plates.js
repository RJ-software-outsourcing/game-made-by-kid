// Patterns are traced in the 320 px factory portraits. Each casting has a
// crowned front, rolled lip, tapered sides and a back, attached to its own joint.
import { BufferGeometry, Float32BufferAttribute } from '../vendor/three.module.js'
import { finishes } from './metalwork.js'

export const factoryAngles = [
  [-32, 5],
  [-29, 11],
  [-19, 8],
  [-14, 4],
  [-34, 5],
  [52, 11]
].map(([yaw, lift]) => ({ yaw: (yaw * Math.PI) / 180, lift: (lift * Math.PI) / 180 }))

export function factoryView(camera, chassis, height, distance = 5) {
  const { yaw, lift } = factoryAngles[chassis]
  camera.clearViewOffset()
  camera.position.set(
    distance * Math.cos(lift) * Math.sin(yaw),
    height + distance * Math.sin(lift),
    distance * Math.cos(lift) * Math.cos(yaw)
  )
  camera.lookAt(0, height, 0)
  camera.updateProjectionMatrix()
}

const patterns = {
  rivetHip: [
    0,
    [
      [129, 120],
      [167, 117],
      [188, 126],
      [182, 144],
      [162, 150],
      [132, 139]
    ]
  ],
  rivetChest: [
    0,
    [
      [149, 51],
      [160, 46],
      [201, 51],
      [206, 62],
      [202, 96],
      [190, 113],
      [158, 106],
      [151, 90]
    ]
  ],
  rivetThigh: [
    0,
    [
      [116, 137],
      [122, 131],
      [138, 132],
      [140, 138],
      [132, 154],
      [113, 154]
    ]
  ],
  rivetRam: [
    0,
    [
      [39, 145],
      [47, 141],
      [96, 152],
      [94, 178],
      [83, 182],
      [41, 172]
    ]
  ],
  rivetBoot: [
    0,
    [
      [76, 229],
      [91, 223],
      [126, 228],
      [135, 248],
      [133, 266],
      [68, 267],
      [71, 246]
    ]
  ],
  rivetShoulder: [
    0,
    [
      [78, 43],
      [89, 35],
      [107, 43],
      [101, 65],
      [88, 68],
      [78, 61]
    ]
  ],
  roverBlade: [
    1,
    [
      [122, 177],
      [250, 165],
      [262, 168],
      [306, 228],
      [116, 248],
      [100, 244]
    ]
  ],
  roverHood: [
    1,
    [
      [102, 114],
      [176, 111],
      [206, 120],
      [234, 164],
      [154, 172],
      [121, 144]
    ]
  ],
  knuckleShoulder: [
    3,
    [
      [43, 58],
      [56, 40],
      [70, 29],
      [86, 25],
      [112, 34],
      [114, 40],
      [103, 64],
      [99, 68],
      [79, 57],
      [61, 55]
    ]
  ],
  knuckleFarCap: [
    3,
    [
      [215, 43],
      [229, 39],
      [244, 39],
      [256, 48],
      [268, 68],
      [249, 77],
      [236, 74],
      [227, 57]
    ]
  ],
  knuckleFist: [
    3,
    [
      [42, 93],
      [54, 82],
      [69, 78],
      [84, 80],
      [105, 91],
      [118, 105],
      [116, 115],
      [101, 147],
      [93, 158],
      [77, 156],
      [47, 142],
      [38, 133],
      [36, 119]
    ]
  ],
  knuckleFarFist: [
    3,
    [
      [231, 107],
      [241, 96],
      [264, 87],
      [277, 87],
      [286, 94],
      [304, 130],
      [306, 139],
      [298, 148],
      [271, 161],
      [263, 159],
      [244, 137]
    ]
  ],
  knuckleChest: [
    3,
    [
      [135, 58],
      [157, 56],
      [177, 60],
      [198, 57],
      [217, 57],
      [225, 69],
      [213, 92],
      [199, 112],
      [188, 121],
      [163, 118],
      [148, 102],
      [136, 81]
    ]
  ],
  knuckleHip: [
    3,
    [
      [133, 131],
      [146, 129],
      [160, 136],
      [181, 137],
      [198, 129],
      [203, 139],
      [196, 151],
      [183, 163],
      [161, 163],
      [151, 157],
      [137, 151]
    ]
  ],
  knuckleBrace: [
    3,
    [
      [50, 74],
      [60, 69],
      [69, 74],
      [50, 126],
      [38, 142],
      [25, 139],
      [22, 124],
      [28, 103]
    ]
  ],
  knuckleBoot: [
    3,
    [
      [66, 243],
      [76, 229],
      [102, 225],
      [116, 230],
      [125, 247],
      [123, 271],
      [57, 272],
      [59, 253]
    ]
  ],
  knuckleGreave: [
    3,
    [
      [83, 198],
      [89, 187],
      [114, 190],
      [126, 199],
      [120, 218],
      [101, 217],
      [77, 226],
      [77, 215]
    ]
  ],
  knuckleHelm: [
    3,
    [
      [148, 24],
      [152, 16],
      [162, 11],
      [176, 12],
      [186, 18],
      [190, 27],
      [188, 43],
      [180, 51],
      [152, 49],
      [145, 38]
    ]
  ],
  striderChest: [
    4,
    [
      [151, 29],
      [163, 28],
      [177, 32],
      [201, 34],
      [199, 47],
      [174, 96],
      [168, 93],
      [158, 62]
    ]
  ],
  striderBoot: [
    4,
    [
      [110, 261],
      [117, 262],
      [125, 281],
      [89, 280],
      [91, 275],
      [102, 263]
    ]
  ],
  rotorSkirt: [
    2,
    [
      [132, 192],
      [249, 179],
      [265, 181],
      [264, 206],
      [253, 215],
      [134, 227],
      [131, 219]
    ]
  ],
  cometSkirt: [
    5,
    [
      [248, 184],
      [263, 177],
      [279, 178],
      [282, 209],
      [267, 220],
      [250, 218]
    ]
  ],
  cometFin: [
    5,
    [
      [183, 116],
      [207, 58],
      [212, 54],
      [207, 92],
      [201, 116]
    ]
  ]
}

export function casting(p, key, at, size, rotation = [0, 0, 0], options = {}) {
  const [chassis, points] = patterns[key]
  const [w, h, depth] = size
  const { crown = 0.12, rake = 0, mirror = false } = options
  const g = p.template('factory:' + [key, w, h, depth, crown, rake, mirror].join('/'), () => {
    const xs = points.map((v) => v[0]),
      ys = points.map((v) => v[1])
    const left = Math.min(...xs),
      top = Math.min(...ys),
      wide = Math.max(...xs) - left,
      tall = Math.max(...ys) - top
    const vertices = points.map(([u, v]) => [
      (mirror ? -1 : 1) * ((u - left) / wide - 0.5) * w,
      (0.5 - (v - top) / tall) * h,
      u,
      v
    ])
    const n = vertices.length,
      positions = [],
      stamp = [],
      indices = []
    // Counterclockwise as seen from the front, including mirrored castings.
    const area = vertices.reduce((sum, a, i) => {
      const b = vertices[(i + 1) % n]
      return sum + a[0] * b[1] - a[1] * b[0]
    }, 0)
    if (area < 0) vertices.reverse()
    const mean = vertices.reduce((acc, v) => acc.map((x, j) => x + v[j] / n), [0, 0, 0, 0])
    const bands = [
      [0.76, -0.52],
      [0.97, -0.35],
      [1, 0.19],
      [0.95, 0.33],
      [0.67, 0.42],
      [0.28, 0.47]
    ]
    for (const [k, z] of bands)
      for (const [x, y, u, v] of vertices) {
        const px = mean[0] + (x - mean[0]) * k,
          py = mean[1] + (y - mean[1]) * k
        positions.push(px, py, depth * z + py * rake + (0.5 - Math.abs(px) / w) * depth * crown)
        // Keep the lip and return flange on the same worn patch as the face.
        const uvScale = z < 0.19 ? 0.94 : k
        stamp.push(
          (chassis * 320 + mean[2] + (u - mean[2]) * uvScale) / 1920,
          1 - (mean[3] + (v - mean[3]) * uvScale) / 320
        )
      }
    for (let j = 0; j < bands.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = j * n + i,
          b = j * n + ((i + 1) % n)
        indices.push(a, b, b + n, a, b + n, a + n)
      }
    const face = (bands.length - 1) * n
    for (let i = 1; i < n - 1; i++) indices.push(0, i + 1, i, face, face + i, face + i + 1)
    const mesh = new BufferGeometry()
    mesh.setAttribute('position', new Float32BufferAttribute(positions, 3))
    mesh.setAttribute('stamp', new Float32BufferAttribute(stamp, 2))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    return mesh
  })
  p.add(g, '#aaa59e', finishes.metal, at, [1, 1, 1], rotation)
}

// A continuous unwrap keeps the rolled rim and the bevels registered across
// separate pressings while the batch still uses a single material.
export function plateProjection(p, first, chassis, sample) {
  for (const piece of p.pieces.slice(first)) {
    const pos = piece.geometry.attributes.position,
      m = piece.matrix.elements
    const data = new Float32Array(pos.count * 2)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i)
      const [u, v] = sample(
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14]
      )
      data[i * 2] = (320 * chassis + u) / 1920
      data[i * 2 + 1] = 1 - v / 320
    }
    piece.stamp = new Float32BufferAttribute(data, 2)
  }
}
