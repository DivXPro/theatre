import type {Object3D, SkinnedMesh} from 'three'

export function enableSkinnedMeshPicking(root: Object3D): void {
  root.traverse((object) => {
    const mesh = object as SkinnedMesh
    if (!mesh.isSkinnedMesh) return
    const raycast = mesh.raycast
    let previous = new Float64Array(0)
    let sphere = mesh.boundingSphere
    let box = mesh.boundingBox
    mesh.raycast = (raycaster, intersections) => {
      const matrices = [
        mesh.bindMatrixInverse,
        ...mesh.skeleton.bones.map((bone) => bone.matrixWorld),
      ]
      const size = matrices.length * 16
      let changed =
        previous.length !== size ||
        sphere !== mesh.boundingSphere ||
        box !== mesh.boundingBox
      if (previous.length !== size) previous = new Float64Array(size)
      let offset = 0
      for (const matrix of matrices) {
        for (const value of matrix.elements) {
          if (previous[offset] !== value) changed = true
          previous[offset++] = value
        }
      }
      if (changed) {
        mesh.computeBoundingSphere()
        if (mesh.boundingBox) mesh.computeBoundingBox()
        sphere = mesh.boundingSphere
        box = mesh.boundingBox
      }
      raycast.call(mesh, raycaster, intersections)
    }
  })
}
