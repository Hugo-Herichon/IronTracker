// ===========================================================
// OrbitControls minimal — rotation à la souris/doigt
// Version standalone pour Three.js 0.149+
// ===========================================================

THREE.OrbitControls = function(camera, domElement) {
  this.camera = camera;
  this.domElement = domElement;
  this.target = new THREE.Vector3();

  // Options
  this.enableDamping = false;
  this.dampingFactor = 0.05;
  this.enableZoom = false;
  this.enablePan = false;
  this.minPolarAngle = 0;
  this.maxPolarAngle = Math.PI;
  this.rotateSpeed = 1.0;

  // État interne
  var scope = this;
  var spherical = new THREE.Spherical();
  var sphericalDelta = new THREE.Spherical();
  var rotateStart = new THREE.Vector2();
  var rotateEnd = new THREE.Vector2();
  var rotateDelta = new THREE.Vector2();
  var isDragging = false;

  // ---------- Mise à jour caméra ----------
  this.update = function() {
    var offset = new THREE.Vector3();
    offset.copy(camera.position).sub(scope.target);
    spherical.setFromVector3(offset);

    if (scope.enableDamping) {
      spherical.theta += sphericalDelta.theta * scope.dampingFactor;
      spherical.phi += sphericalDelta.phi * scope.dampingFactor;
    } else {
      spherical.theta += sphericalDelta.theta;
      spherical.phi += sphericalDelta.phi;
    }

    // Limites verticales
    spherical.phi = Math.max(scope.minPolarAngle, Math.min(scope.maxPolarAngle, spherical.phi));
    spherical.makeSafe();

    offset.setFromSpherical(spherical);
    camera.position.copy(scope.target).add(offset);
    camera.lookAt(scope.target);

    if (scope.enableDamping) {
      sphericalDelta.theta *= (1 - scope.dampingFactor);
      sphericalDelta.phi *= (1 - scope.dampingFactor);
    } else {
      sphericalDelta.set(0, 0, 0);
    }
  };

  // ---------- Conversion mouvement → rotation ----------
  function rotation(deltaX, deltaY) {
    var element = scope.domElement;
    sphericalDelta.theta -= 2 * Math.PI * deltaX / element.clientHeight * scope.rotateSpeed;
    sphericalDelta.phi   -= 2 * Math.PI * deltaY / element.clientHeight * scope.rotateSpeed;
  }

  // ---------- Souris ----------
  function onMouseDown(e) {
    e.preventDefault();
    isDragging = true;
    rotateStart.set(e.clientX, e.clientY);
  }
  function onMouseMove(e) {
    if (!isDragging) return;
    rotateEnd.set(e.clientX, e.clientY);
    rotateDelta.subVectors(rotateEnd, rotateStart);
    rotation(rotateDelta.x, rotateDelta.y);
    rotateStart.copy(rotateEnd);
  }
  function onMouseUp() {
    isDragging = false;
  }

  // ---------- Tactile ----------
  function onTouchStart(e) {
    if (e.touches.length !== 1) return;
    isDragging = true;
    rotateStart.set(e.touches[0].clientX, e.touches[0].clientY);
  }
  function onTouchMove(e) {
    if (!isDragging || e.touches.length !== 1) return;
    e.preventDefault();
    rotateEnd.set(e.touches[0].clientX, e.touches[0].clientY);
    rotateDelta.subVectors(rotateEnd, rotateStart);
    rotation(rotateDelta.x, rotateDelta.y);
    rotateStart.copy(rotateEnd);
  }
  function onTouchEnd() {
    isDragging = false;
  }

  // ---------- Branchement ----------
  domElement.addEventListener('mousedown', onMouseDown);
  domElement.addEventListener('mousemove', onMouseMove);
  domElement.addEventListener('mouseup', onMouseUp);
  domElement.addEventListener('mouseleave', onMouseUp);
  domElement.addEventListener('touchstart', onTouchStart, { passive: false });
  domElement.addEventListener('touchmove', onTouchMove, { passive: false });
  domElement.addEventListener('touchend', onTouchEnd);

  // Init
  this.update();
};
