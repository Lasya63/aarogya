const signUpButton = document.getElementById('signUp');
const signInButton = document.getElementById('signIn');
const container = document.getElementById('auth-container');

// Toggle sliding transition 
signUpButton.addEventListener('click', () => {
	container.classList.add("right-panel-active");
});

signInButton.addEventListener('click', () => {
	container.classList.remove("right-panel-active");
});

// Subtle background particles
const particlesContainer = document.getElementById('particles');
const numParticles = 40;

for (let i = 0; i < numParticles; i++) {
  const particle = document.createElement('div');
  particle.style.position = 'absolute';
  particle.style.width = `${Math.random() * 4 + 2}px`;
  particle.style.height = particle.style.width;
  particle.style.background = 'rgba(0, 212, 255, 0.15)';
  particle.style.borderRadius = '50%';
  particle.style.left = `${Math.random() * 100}vw`;
  particle.style.top = `${Math.random() * 100}vh`;
  
  // Animation delay and duration
  const duration = Math.random() * 20 + 10;
  const delay = Math.random() * 5;
  
  particle.animate([
    { transform: 'translateY(0) scale(1)', opacity: 0.2 },
    { transform: `translateY(-${Math.random() * 200 + 100}px) translateX(${Math.random() * 100 - 50}px) scale(1.5)`, opacity: 0 }
  ], {
    duration: duration * 1000,
    delay: delay * 1000,
    iterations: Infinity,
    easing: 'linear'
  });

  particlesContainer.appendChild(particle);
}
