import {
  Bone,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  MeshBasicMaterial,
  Raycaster,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from 'three'
import {enableSkinnedMeshPicking} from './skinnedMeshPicking'

function createCharacter() {
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 0, 1, 0], 3),
  )
  geometry.setAttribute(
    'skinIndex',
    new Uint16BufferAttribute(Array(12).fill(0), 4),
  )
  geometry.setAttribute(
    'skinWeight',
    new Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4),
  )
  const mesh = new SkinnedMesh(
    geometry,
    new MeshBasicMaterial({side: DoubleSide}),
  )
  const bone = new Bone()
  mesh.add(bone)
  mesh.bind(new Skeleton([bone]))
  const character = new Group()
  character.add(mesh)
  character.updateMatrixWorld(true)
  mesh.computeBoundingSphere()
  mesh.computeBoundingBox()
  enableSkinnedMeshPicking(character)
  return {character, mesh, bone}
}

test('picks a skinned mesh after its bones move outside cached bounds', () => {
  const {character, bone} = createCharacter()
  bone.position.x = 5
  character.updateMatrixWorld(true)
  const ray = new Raycaster(new Vector3(5, 0, 3), new Vector3(0, 0, -1))
  expect(ray.intersectObject(character, true)).toHaveLength(1)
  bone.position.x = -5
  character.updateMatrixWorld(true)
  ray.ray.origin.x = -5
  expect(ray.intersectObject(character, true)).toHaveLength(1)
  ray.ray.origin.x = 5
  expect(ray.intersectObject(character, true)).toHaveLength(0)
})

test('picks a skinned mesh after the character moves', () => {
  const {character} = createCharacter()
  character.position.x = 3
  character.updateMatrixWorld(true)
  const ray = new Raycaster(new Vector3(3, 0, 3), new Vector3(0, 0, -1))
  expect(ray.intersectObject(character, true)).toHaveLength(1)
})
