import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import '@google/model-viewer';

function App() {
    const [flavor, setFlavor] = useState('classic');
    const [activeSection, setActiveSection] = useState('home');
    
    const isSwitchingRef = useRef(false);
    const switchSpinRef = useRef(0);
    const blueTextureRef = useRef(null);
    const greenTextureRef = useRef(null);

    const modelViewerRef = useRef(null);
    const berriesFGRef = useRef(null);
    const berriesBGRef = useRef(null);
    const leavesBGRef = useRef(null);
    const bubblesContainerRef = useRef(null);

    const mouseRef = useRef({ x: 0, y: 0, px: 0, py: 0 });
    const currentMouseRef = useRef({ x: 0, y: 0 });

    const scrollAngleRef = useRef(25);
    const scrollScaleRef = useRef(1);

    // Preload textures & Warm up shaders
    useEffect(() => {
        const modelViewer = modelViewerRef.current;
        if (!modelViewer) return;

        const handleLoad = async () => {
            try {
                blueTextureRef.current = await modelViewer.createTexture('https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/blue%20base%20color.jpg');
                greenTextureRef.current = await modelViewer.createTexture('https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/green%20base%20color.jpg');

                // Shader Warm-up: Briefly apply textures to compile shaders
                if (modelViewer.model) {
                    const material = modelViewer.model.materials[0];
                    if (material && material.pbrMetallicRoughness.baseColorTexture) {
                        // Apply blue
                        material.pbrMetallicRoughness.baseColorTexture.setTexture(blueTextureRef.current);
                        await new Promise(r => requestAnimationFrame(r));
                        // Apply green back
                        material.pbrMetallicRoughness.baseColorTexture.setTexture(greenTextureRef.current);
                    }
                }
            } catch (e) {
                console.error("Texture preload failed", e);
            }
        };

        modelViewer.addEventListener('load', handleLoad);
        return () => {
            modelViewer.removeEventListener('load', handleLoad);
        };
    }, []);

    // Interactive JavaScript Loop (Tilt, Parallax, Repulsion, Floating)
    useEffect(() => {
        const handleMouseMove = (e) => {
            mouseRef.current.x = (e.clientX / window.innerWidth) - 0.5;
            mouseRef.current.y = (e.clientY / window.innerHeight) - 0.5;
            mouseRef.current.px = e.clientX;
            mouseRef.current.py = e.clientY;
        };

        window.addEventListener('mousemove', handleMouseMove);

        // Initialize dataset attributes on all berries
        const berries = document.querySelectorAll('.berry');
        berries.forEach(b => {
            b.dataset.rx = 0;
            b.dataset.ry = 0;
            b.dataset.angle = Math.random() * 360;
            b.dataset.baseX = 0;
            b.dataset.baseY = 0;
            b.dataset.targetRx = 0;
            b.dataset.targetRy = 0;
        });

        let animFrameId;

        const animate = () => {
            const time = Date.now() * 0.001;
            const mouse = mouseRef.current;
            const currentMouse = currentMouseRef.current;

            // Smoothly interpolate current mouse to target mouse
            currentMouse.x += (mouse.x - currentMouse.x) * 0.05;
            currentMouse.y += (mouse.y - currentMouse.y) * 0.05;

            // Update product position/rotation (combining scroll angle + cursor shift)
            if (modelViewerRef.current) {
                const baseAngle = scrollAngleRef.current;
                const baseScale = scrollScaleRef.current;
                const cursorRotation = currentMouse.x * 15; // subtle tilt based on mouse X
                
                modelViewerRef.current.style.transform = `translate(-50%, -50%) scale(${baseScale}) rotate(${baseAngle + cursorRotation}deg)`;

                // Tilt the product can depth view
                modelViewerRef.current.cameraOrbit = `${(currentMouse.x * 40) + switchSpinRef.current}deg ${90 + (currentMouse.y * 20)}deg 380%`;
            }

            // Update parallax containers
            if (berriesFGRef.current) {
                berriesFGRef.current.style.transform = `translate(${currentMouse.x * 60}px, ${currentMouse.y * 60}px)`;
            }
            if (berriesBGRef.current) {
                berriesBGRef.current.style.transform = `translate(${currentMouse.x * -30}px, ${currentMouse.y * -30}px)`;
            }
            if (leavesBGRef.current) {
                leavesBGRef.current.style.transform = `translate(${currentMouse.x * -15}px, ${currentMouse.y * -15}px)`;
            }

            // Update each berry with its own smoothing and float - ONLY IF NOT SWITCHING
            if (!isSwitchingRef.current) {
                berries.forEach((berry, i) => {
                    const berryRect = berry.getBoundingClientRect();
                    const berryX = berryRect.left + berryRect.width / 2;
                    const berryY = berryRect.top + berryRect.height / 2;

                    const diffX = mouse.px - berryX;
                    const diffY = mouse.py - berryY;
                    const distance = Math.sqrt(diffX * diffX + diffY * diffY);

                    let targetRx = 0, targetRy = 0, speedMult = 1;

                    if (distance < 400) {
                        const force = (400 - distance) / 400;
                        targetRx = (diffX / distance) * force * -80;
                        targetRy = (diffY / distance) * force * -80;
                        speedMult = 1 + force * 5;
                    }

                    // Lerp repulsion values
                    let rx = parseFloat(berry.dataset.rx) || 0;
                    let ry = parseFloat(berry.dataset.ry) || 0;
                    let angle = parseFloat(berry.dataset.angle) || 0;
                    let baseX = parseFloat(berry.dataset.baseX) || 0;
                    let baseY = parseFloat(berry.dataset.baseY) || 0;

                    rx += (targetRx - rx) * 0.1;
                    ry += (targetRy - ry) * 0.1;
                    angle += 0.2 * speedMult;

                    berry.dataset.rx = rx;
                    berry.dataset.ry = ry;
                    berry.dataset.angle = angle;

                    // Floating effect
                    const dur = [5, 7, 6, 8, 5.5, 6.5, 9, 11, 10][i % 9];
                    const phase = (time + i * 0.7) * (Math.PI * 2 / dur);
                    const floatY = Math.sin(phase) * 15;
                    const floatAngle = Math.cos(phase) * 6;

                    berry.style.transform = `translate(calc(${rx + baseX}px), calc(${ry + baseY}px + ${floatY}px)) rotate(calc(${angle}deg + ${floatAngle}deg))`;
                });
            }

            // Update leaves with float - ALWAYS
            document.querySelectorAll('.leaf').forEach((leaf, i) => {
                const dur = 10 + i * 2;
                const phase = (time + i * 1.2) * (Math.PI * 2 / dur);
                const floatY = Math.sin(phase) * 20;
                const floatX = Math.cos(phase * 0.5) * 15;
                const floatAngle = Math.sin(phase * 0.3) * 15;
                leaf.style.transform = `translate(${floatX}px, ${floatY}px) rotate(${floatAngle}deg)`;
            });

            animFrameId = requestAnimationFrame(animate);
        };

        animFrameId = requestAnimationFrame(animate);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            cancelAnimationFrame(animFrameId);
        };
    }, []);

    // Scroll interpolation & Nav Highlight listener
    useEffect(() => {
        const lerp = (start, end, amt) => (1 - amt) * start + amt * end;

        const handleScroll = () => {
            const scrollY = window.scrollY;
            const vh = window.innerHeight;

            // Fade out leaves and berries when scrolling past hero section
            const fadeFactor = Math.max(0, 1 - scrollY / (0.6 * vh));
            if (berriesFGRef.current) berriesFGRef.current.style.opacity = fadeFactor;
            if (berriesBGRef.current) berriesBGRef.current.style.opacity = fadeFactor;
            if (leavesBGRef.current) leavesBGRef.current.style.opacity = fadeFactor;

            // Check if is mobile/tablet sizing
            const isMobile = window.innerWidth <= 1200;
            if (isMobile) {
                // Fade out can to prevent overlap on mobile scrolling
                if (modelViewerRef.current) {
                    if (scrollY > 0.5 * vh) {
                        modelViewerRef.current.style.opacity = 0;
                        modelViewerRef.current.style.pointerEvents = 'none';
                    } else {
                        modelViewerRef.current.style.opacity = 1;
                        modelViewerRef.current.style.pointerEvents = 'auto';
                    }
                }

                // Simple active section trigger for mobile nav
                const sections = ['home', 'ingredients', 'taste', 'eco', 'reviews'];
                let currentSec = 'home';
                for (const sec of sections) {
                    const el = document.getElementById(sec);
                    if (el) {
                        const rect = el.getBoundingClientRect();
                        if (rect.top <= vh * 0.4) {
                            currentSec = sec;
                        }
                    }
                }
                setActiveSection(currentSec);
                return;
            }

            // Desktop scroll-linked can transformations
            let targetLeft = 50;
            let targetTop = 50;
            let targetScale = 1;
            let targetAngle = 25;
            let targetOpacity = 1;

            if (scrollY <= vh) {
                // 1. Hero -> Ingredients (Can moves to left side)
                const t = scrollY / vh;
                targetLeft = lerp(50, 25, t);
                targetTop = 50;
                targetScale = lerp(1, 0.9, t);
                targetAngle = lerp(25, -15, t);
                targetOpacity = 1;
                setActiveSection(t < 0.5 ? 'home' : 'ingredients');
            } else if (scrollY <= 2 * vh) {
                // 2. Ingredients -> Taste (Can moves to right side)
                const t = (scrollY - vh) / vh;
                targetLeft = lerp(25, 75, t);
                targetTop = 50;
                targetScale = lerp(0.9, 0.95, t);
                targetAngle = lerp(-15, 45, t);
                targetOpacity = 1;
                setActiveSection(t < 0.5 ? 'ingredients' : 'taste');

                // Animate progress bars in Taste section
                const meters = document.querySelectorAll('.taste-meter-fill');
                if (t > 0.1) {
                    meters.forEach((meter) => {
                        if (meter.classList.contains('sweetness-fill')) meter.style.width = '65%';
                        if (meter.classList.contains('acidity-fill')) meter.style.width = '80%';
                        if (meter.classList.contains('carbonation-fill')) meter.style.width = '95%';
                    });
                }
            } else if (scrollY <= 3 * vh) {
                // 3. Taste -> Eco (Can centers and shrinks inside the ring)
                const t = (scrollY - 2 * vh) / vh;
                targetLeft = lerp(75, 50, t);
                targetTop = 50;
                targetScale = lerp(0.95, 0.65, t);
                targetAngle = lerp(45, 10, t);
                targetOpacity = 1;
                setActiveSection(t < 0.5 ? 'taste' : 'eco');
            } else {
                // 4. Eco -> Reviews (Can fades out completely)
                const t = Math.min(1, (scrollY - 3 * vh) / vh);
                targetLeft = 50;
                targetTop = 50;
                targetScale = lerp(0.65, 0.4, t);
                targetAngle = lerp(10, 0, t);
                targetOpacity = lerp(1, 0, t);
                setActiveSection(t < 0.5 ? 'eco' : 'reviews');
            }

            if (modelViewerRef.current) {
                modelViewerRef.current.style.left = `${targetLeft}%`;
                modelViewerRef.current.style.top = `${targetTop}%`;
                modelViewerRef.current.style.opacity = targetOpacity;
                modelViewerRef.current.style.pointerEvents = targetOpacity < 0.1 ? 'none' : 'auto';

                scrollAngleRef.current = targetAngle;
                scrollScaleRef.current = targetScale;
            }
        };

        window.addEventListener('scroll', handleScroll);
        handleScroll(); // Initial invoke
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Bubbles Spawner
    useEffect(() => {
        const bubblesContainer = bubblesContainerRef.current;
        if (!bubblesContainer) return;

        const createBubble = () => {
            const bubble = document.createElement('img');
            bubble.src = 'https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/bubble.png';
            bubble.className = 'bubble-img';
            const size = Math.random() * 20 + 10 + 'px';
            bubble.style.width = size;
            bubble.style.height = 'auto';
            bubble.style.left = Math.random() * 100 + '%';
            bubble.style.bottom = '-50px';
            bubble.style.opacity = Math.random() * 0.4 + 0.2;

            const duration = Math.random() * 6 + 4;
            bubble.style.animation = `floatUpImg ${duration}s linear forwards`;

            bubblesContainer.appendChild(bubble);
            setTimeout(() => {
                if (bubblesContainer.contains(bubble)) {
                    bubble.remove();
                }
            }, duration * 1000);
        };

        const intervalId = setInterval(createBubble, 400);
        return () => {
            clearInterval(intervalId);
        };
    }, []);

    const switchFlavor = async (nextFlavor) => {
        if (isSwitchingRef.current || flavor === nextFlavor) return;
        isSwitchingRef.current = true;
        setFlavor(nextFlavor);

        const body = document.body;
        const berries = document.querySelectorAll('.berry');
        const heroCenter = document.querySelector('.hero-center');

        // 1. Background Animation
        const targetColors = nextFlavor === 'blue' ?
            { inner: '#0b4f8a', mid: '#04294e', outer: '#010c14' } :
            { inner: '#0b8a78', mid: '#044e3b', outer: '#011411' };

        gsap.to(body, {
            '--bg-inner': targetColors.inner,
            '--bg-mid': targetColors.mid,
            '--bg-outer': targetColors.outer,
            duration: 1.5,
            ease: 'power2.inOut'
        });

        // 2. Can Spin Animation
        const spinObj = { val: 0, blur: 0 };
        gsap.to(spinObj, {
            val: 360,
            blur: 15,
            duration: 0.6,
            ease: "power2.in",
            onUpdate: () => {
                switchSpinRef.current = spinObj.val;
                if (modelViewerRef.current) {
                    modelViewerRef.current.style.filter = `blur(${spinObj.blur}px)`;
                }
            },
            onComplete: async () => {
                // SWAP at peak
                if (nextFlavor === 'blue') {
                    body.classList.add('blue-theme');
                    if (modelViewerRef.current && modelViewerRef.current.model && blueTextureRef.current) {
                        modelViewerRef.current.model.materials.forEach(material => {
                            if (material.pbrMetallicRoughness.baseColorTexture) {
                                material.pbrMetallicRoughness.baseColorTexture.setTexture(blueTextureRef.current);
                            }
                        });
                    }
                } else {
                    body.classList.remove('blue-theme');
                    if (modelViewerRef.current && modelViewerRef.current.model && greenTextureRef.current) {
                        modelViewerRef.current.model.materials.forEach(material => {
                            if (material.pbrMetallicRoughness.baseColorTexture) {
                                material.pbrMetallicRoughness.baseColorTexture.setTexture(greenTextureRef.current);
                            }
                        });
                    }
                }

                // Swap berry sources at peak
                berries.forEach((berry) => {
                    berry.src = nextFlavor === 'blue' 
                        ? 'https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/blueberry.glb'
                        : 'https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb';
                });

                gsap.to(spinObj, {
                    val: 720,
                    blur: 0,
                    duration: 1.5,
                    ease: "back.out(0.7)",
                    onUpdate: () => {
                        switchSpinRef.current = spinObj.val;
                        if (modelViewerRef.current) {
                            modelViewerRef.current.style.filter = `blur(${spinObj.blur}px)`;
                        }
                    },
                    onComplete: () => {
                        switchSpinRef.current = 0;
                        if (modelViewerRef.current) {
                            modelViewerRef.current.style.filter = 'none';
                        }
                    }
                });
            }
        });

        // 3. Berries Implode/Explode
        let completedBerries = 0;
        berries.forEach((berry, i) => {
            const bW = berry.offsetWidth / 2;
            const bH = berry.offsetHeight / 2;
            const centerX = (window.innerWidth / 2 - berry.offsetLeft - bW);
            const centerY = (window.innerHeight / 2 - berry.offsetTop - bH);

            const startAngle = parseFloat(berry.dataset.angle) || 0;
            const currentBaseX = parseFloat(berry.dataset.baseX) || 0;
            const currentBaseY = parseFloat(berry.dataset.baseY) || 0;

            const nextBaseX = (Math.random() - 0.5) * 200;
            const nextBaseY = (Math.random() - 0.5) * 200;

            gsap.set(berry, {
                rotation: startAngle,
                x: currentBaseX,
                y: currentBaseY
            });

            const berryTl = gsap.timeline();

            berryTl.to(berry, {
                x: centerX,
                y: centerY,
                rotation: startAngle + 45,
                scale: 0.1,
                opacity: 0,
                duration: 0.5,
                ease: "power2.in",
                onComplete: () => {
                    if (heroCenter) heroCenter.style.zIndex = 50;
                }
            })
            .to(berry, {
                duration: 0.3
            })
            .to(berry, {
                onStart: () => {
                    if (heroCenter) heroCenter.style.zIndex = 1;
                },
                x: nextBaseX,
                y: nextBaseY,
                rotation: startAngle + 90,
                scale: 1,
                opacity: 1,
                duration: 0.9,
                ease: "back.out(1.5)",
                onComplete: () => {
                    berry.dataset.angle = startAngle + 90;
                    berry.dataset.baseX = nextBaseX;
                    berry.dataset.baseY = nextBaseY;
                    berry.dataset.rx = 0;
                    berry.dataset.ry = 0;

                    completedBerries++;
                    if (completedBerries === berries.length) {
                        isSwitchingRef.current = false;
                    }
                }
            });
        });
    };

    const handleArrowNavigation = (direction) => {
        if (isSwitchingRef.current) return;
        const targetFlavor = flavor === 'classic' ? 'blue' : 'classic';
        switchFlavor(targetFlavor);
    };

    const handleNavClick = (e, sectionId) => {
        e.preventDefault();
        const section = document.getElementById(sectionId);
        if (section) {
            section.scrollIntoView({ behavior: 'smooth' });
        }
    };

    return (
        <>
            <div id="bubbles-container" ref={bubblesContainerRef}></div>

            <header className="header">
                <div className="logo">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" />
                        <path d="M12 8V16M8 12H16" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                    </svg>
                    <span>Soda</span>
                </div>
                <nav className="nav glass">
                    <a href="#home" className={`nav-item ${activeSection === 'home' ? 'active' : ''}`} onClick={(e) => handleNavClick(e, 'home')}>Home</a>
                    <a href="#ingredients" className={`nav-item ${activeSection === 'ingredients' ? 'active' : ''}`} onClick={(e) => handleNavClick(e, 'ingredients')}>Ingredients</a>
                    <a href="#taste" className={`nav-item ${activeSection === 'taste' ? 'active' : ''}`} onClick={(e) => handleNavClick(e, 'taste')}>Taste</a>
                    <a href="#eco" className={`nav-item ${activeSection === 'eco' ? 'active' : ''}`} onClick={(e) => handleNavClick(e, 'eco')}>Eco</a>
                    <a href="#reviews" className={`nav-item ${activeSection === 'reviews' ? 'active' : ''}`} onClick={(e) => handleNavClick(e, 'reviews')}>Reviews</a>
                </nav>
                <button className="contact-btn">Contact Us</button>
            </header>

            {/* Center product (the 3D can) - Keep it fixed at root level so it stays visible during scrolls */}
            <model-viewer id="product-model" ref={modelViewerRef} src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/deit_soda2.glb" alt="Diet Soda 3D Model" camera-controls disable-zoom shadow-intensity="0" environment-image="neutral" exposure="1.5" interaction-prompt="none" camera-orbit="0deg 90deg 380%" field-of-view="30deg" className="main-product-3d">
            </model-viewer>

            <main>
                {/* Section 1: Hero */}
                <div id="home" className="section hero">
                    <div className="hero-content">
                        {/* Floating leaves (far background) */}
                        <div className="leaves-container" ref={leavesBGRef}>
                            <model-viewer className="leaf l1" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/leaves.glb" environment-image="neutral" exposure="1.0" interaction-prompt="none" camera-orbit="45deg 75deg 105%"></model-viewer>
                            <model-viewer className="leaf l2" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/leaves.glb" environment-image="neutral" exposure="1.0" interaction-prompt="none" camera-orbit="-30deg 60deg 105%"></model-viewer>
                            <model-viewer className="leaf l3" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/leaves.glb" environment-image="neutral" exposure="1.0" interaction-prompt="none" camera-orbit="120deg 85deg 105%"></model-viewer>
                            <model-viewer className="leaf l4" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/leaves.glb" environment-image="neutral" exposure="1.0" interaction-prompt="none" camera-orbit="10deg 45deg 105%"></model-viewer>
                        </div>

                        {/* Left column */}
                        <div className="hero-left">
                            <h1 className="main-title large-animation-1">
                                <span className="outline">Pure</span><br />
                                Zero
                            </h1>
                            <p className="description">
                                Unleash the crisp taste of zero sugar. <br />
                                Refreshment redefined in every bubble — <br />
                                all in one sleek design.
                            </p>
                            <div className="cta-group">
                                <button className="primary-btn">
                                    Shop Now
                                    <span className="plus-icon">+</span>
                                </button>
                            </div>
                            <div className="award-badge">
                                <div className="award-icon">
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M12 15L15 18L19 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                                        <path d="M7 10L12 15L17 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                                    </svg>
                                </div>
                                <div className="award-text">
                                    <span className="award-title">DESIGN AWARDS</span>
                                    <span className="award-subtitle">PREMIUM BEVERAGE 2025</span>
                                </div>
                            </div>
                        </div>

                        {/* Background berries (behind the can) */}
                        <div className="berries-container-bg" ref={berriesBGRef}>
                            <model-viewer className="berry b7" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb" environment-image="neutral" exposure="1.0" interaction-prompt="none" camera-orbit="-20deg 110deg 105%"></model-viewer>
                            <model-viewer className="berry b8" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb" environment-image="neutral" exposure="1.0" interaction-prompt="none" camera-orbit="160deg 45deg 105%"></model-viewer>
                            <model-viewer className="berry b9" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb" environment-image="neutral" exposure="1.0" interaction-prompt="none" camera-orbit="45deg 20deg 105%"></model-viewer>
                        </div>

                        {/* Center placeholder space for fixed 3D can */}
                        <div className="hero-center"></div>

                        {/* Foreground berries (above text and can) */}
                        <div className="berries-container" ref={berriesFGRef}>
                            <model-viewer className="berry b1" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb" environment-image="neutral" exposure="1.2" interaction-prompt="none" camera-orbit="45deg 120deg 105%"></model-viewer>
                            <model-viewer className="berry b2" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb" environment-image="neutral" exposure="1.2" interaction-prompt="none" camera-orbit="-120deg 45deg 105%"></model-viewer>
                            <model-viewer className="berry b3" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb" environment-image="neutral" exposure="1.2" interaction-prompt="none" camera-orbit="200deg 90deg 105%"></model-viewer>
                            <model-viewer className="berry b4" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb" environment-image="neutral" exposure="1.2" interaction-prompt="none" camera-orbit="10deg 20deg 105%"></model-viewer>
                            <model-viewer className="berry b5" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb" environment-image="neutral" exposure="1.2" interaction-prompt="none" camera-orbit="-45deg 160deg 105%"></model-viewer>
                            <model-viewer className="berry b6" src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb" environment-image="neutral" exposure="1.2" interaction-prompt="none" camera-orbit="80deg 75deg 105%"></model-viewer>
                        </div>

                        {/* Right column */}
                        <div className="hero-right">
                            <div className="product-carousel">
                                <div className="carousel-cards">
                                    <div className={`card ${flavor === 'classic' ? 'active' : ''}`} data-flavor="classic" onClick={() => switchFlavor('classic')}>
                                        <img src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/Green%20Soda.png" alt="Diet Classic" />
                                        <div className="card-info">
                                            <span>Diet Classic</span>
                                            <span>$2.99</span>
                                        </div>
                                    </div>
                                    <div className={`card ${flavor === 'blue' ? 'active' : ''}`} data-flavor="blue" onClick={() => switchFlavor('blue')}>
                                        <img src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/Blue%20Soda.png" alt="Zero Lime" style={{ filter: 'brightness(0.7)' }} />
                                        <div className="card-info">
                                            <span>Zero Lime</span>
                                            <span>$2.99</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="carousel-nav">
                                    <button className="nav-arrow" onClick={() => handleArrowNavigation('left')}>←</button>
                                    <button className="nav-arrow" onClick={() => handleArrowNavigation('right')}>→</button>
                                </div>
                            </div>
                            <h2 className="side-title large-animation-1">
                                <span className="outline">Refreshingly</span><br />
                                Clean
                            </h2>
                        </div>
                    </div>
                </div>

                {/* Section 2: Ingredients */}
                <section id="ingredients" className="section ingredients-section">
                    <div className="ingredients-container">
                        <div className="ingredients-text">
                            <h2 className="section-subtitle">Premium Ingredients</h2>
                            <h3 className="section-title">Pure Nature, Zero Compromise</h3>
                            <p className="section-desc">We believe in complete transparency. Every can of Diet Soda is packed with premium, naturally sourced ingredients that deliver maximum taste with zero sugar.</p>
                        </div>
                        <div className="ingredients-grid">
                            <div className="ingredient-card">
                                <div className="ingredient-num">01</div>
                                <h4 className="ingredient-name">Spring Water</h4>
                                <p className="ingredient-details">Sourced from pure alpine springs, providing a crisp, clean foundation for ultimate carbonated hydration.</p>
                            </div>
                            <div className="ingredient-card">
                                <div className="ingredient-num">02</div>
                                <h4 className="ingredient-name">Real Fruit Extracts</h4>
                                <p className="ingredient-details">Juicy cherries and zesty lime oils distilled naturally to deliver vibrant flavor with no artificial coloring.</p>
                            </div>
                            <div className="ingredient-card">
                                <div className="ingredient-num">03</div>
                                <h4 className="ingredient-name">Organic Stevia Leaf</h4>
                                <p className="ingredient-details">A highly purified extract of organic stevia leaves that sweetens perfectly without the glycemic impact or aftertaste.</p>
                            </div>
                            <div className="ingredient-card">
                                <div className="ingredient-num">04</div>
                                <h4 className="ingredient-name">Green Tea Caffeine</h4>
                                <p className="ingredient-details">A natural, gentle energy boost (35mg) extracted from organic green tea leaves for focus without the jitters.</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Section 3: Taste */}
                <section id="taste" className="section taste-section">
                    <div className="taste-container">
                        <div className="taste-grid">
                            <div className="taste-text-block">
                                <h2 className="section-subtitle">Flavor Profile</h2>
                                <h3 className="section-title">A Symphony of Crisp Notes</h3>
                                <p className="section-desc">Crafted for the refined palate. Our sparkling beverage strikes the perfect balance of carbonation, natural acidity, and subtle sweetness.</p>

                                <div className="taste-meters">
                                    <div className="taste-meter-item">
                                        <div className="taste-meter-header">
                                            <span>Sweetness</span>
                                            <span>65%</span>
                                        </div>
                                        <div className="taste-meter-track">
                                            <div className="taste-meter-fill sweetness-fill"></div>
                                        </div>
                                    </div>
                                    <div className="taste-meter-item">
                                        <div className="taste-meter-header">
                                            <span>Acidity & Zest</span>
                                            <span>80%</span>
                                        </div>
                                        <div className="taste-meter-track">
                                            <div className="taste-meter-fill acidity-fill"></div>
                                        </div>
                                    </div>
                                    <div className="taste-meter-item">
                                        <div className="taste-meter-header">
                                            <span>Carbonation (Crispness)</span>
                                            <span>95%</span>
                                        </div>
                                        <div className="taste-meter-track">
                                            <div className="taste-meter-fill carbonation-fill"></div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="taste-empty-space">
                                {/* Can aligns here on the right side */}
                            </div>
                        </div>
                    </div>
                </section>

                {/* Section 4: Eco */}
                <section id="eco" className="section eco-section">
                    <div className="eco-container">
                        <h2 className="section-subtitle centered">Eco-Friendly</h2>
                        <h3 className="section-title centered">Kind to Your Body, Kind to Earth</h3>

                        <div className="eco-circle-grid">
                            <div className="eco-circle-card left-eco">
                                <div className="eco-icon-wrap">♻️</div>
                                <h4>100% Recyclable</h4>
                                <p>Made from standard aluminum that is infinitely recyclable. Recycle today, back on shelf in 60 days.</p>
                            </div>

                            <div className="eco-circle-center">
                                {/* Can centers and scales down inside this ring */}
                                <div className="eco-glowing-ring"></div>
                            </div>

                            <div className="eco-circle-card right-eco">
                                <div className="eco-icon-wrap">🌱</div>
                                <h4>Carbon Neutral</h4>
                                <p>Our production facilities run entirely on solar energy, off-setting 100% of our carbon footprint.</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Section 5: Reviews */}
                <section id="reviews" className="section reviews-section">
                    <div className="reviews-container">
                        <h2 className="section-subtitle centered">Testimonials</h2>
                        <h3 className="section-title centered">Loved by Taste Makers</h3>

                        <div className="reviews-grid">
                            <div className="review-card">
                                <div className="review-rating">★★★★★</div>
                                <p className="review-text">"Absolutely blew me away. The Zero Lime has this sharp, crisp kick that standard diet sodas just don't have. It's my daily go-to now."</p>
                                <div className="review-author">
                                    <div className="author-avatar">SM</div>
                                    <div className="author-info">
                                        <span className="author-name">Sarah Jenkins</span>
                                        <span className="author-title">Taste Maker & Blogger</span>
                                    </div>
                                </div>
                            </div>

                            <div className="review-card">
                                <div className="review-rating">★★★★★</div>
                                <p className="review-text">"Stevia sweetening is done perfectly here. No weird chemical aftertaste, just pure crisp refreshment. The branding and can look beautiful on my desk."</p>
                                <div className="review-author">
                                    <div className="author-avatar">DR</div>
                                    <div className="author-info">
                                        <span className="author-name">Dr. Elena Rostova</span>
                                        <span className="author-title">Nutrition Specialist</span>
                                    </div>
                                </div>
                            </div>

                            <div className="review-card">
                                <div className="review-rating">★★★★★</div>
                                <p className="review-text">"The packaging is next-level, but what's inside is even better. Refreshing, clean, light, and actually zero calories. Highly recommend the Classic flavor."</p>
                                <div className="review-author">
                                    <div className="author-avatar">MT</div>
                                    <div className="author-info">
                                        <span className="author-name">Marcus Thompson</span>
                                        <span className="author-title">Creative Director</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <footer className="footer">
                            <div className="footer-cta">
                                <h4>Experience Pure Zero Refreshment</h4>
                                <p>Join our newsletter for exclusive flavors and eco updates.</p>
                                <div className="footer-input-group">
                                    <input type="email" placeholder="Enter your email" />
                                    <button className="footer-btn">Subscribe</button>
                                </div>
                            </div>
                            <div className="footer-bottom">
                                <span>© 2026 Soda Inc. All rights reserved.</span>
                                <div className="footer-links">
                                    <a href="#">Privacy Policy</a>
                                    <a href="#">Terms of Service</a>
                                    <a href="#">Eco-Report 2025</a>
                                </div>
                            </div>
                        </footer>
                    </div>
                </section>
            </main>

            {/* Hidden frosted-glass SVG filter */}
            <svg style={{ position: 'absolute', width: 0, height: 0, opacity: 0, pointerEvents: 'none' }}>
                <filter id="frosted">
                    <feTurbulence type="fractalNoise" baseFrequency="0.0125" numOctaves="3" result="noise" />
                    <feDisplacementMap in="SourceGraphic" in2="noise" scale="80" xChannelSelector="R" yChannelSelector="G" />
                </filter>
            </svg>

            <div style={{ display: 'none' }}>
                {/* Preload berry models to avoid lag during switch */}
                <model-viewer src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/blueberry.glb"></model-viewer>
                <model-viewer src="https://api.getlayers.ai/storage/v1/object/public/public/assets/soda-14ff8a788d/cherry.glb"></model-viewer>
            </div>
        </>
    );
}

export default App;
