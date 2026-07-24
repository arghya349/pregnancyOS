document.addEventListener("DOMContentLoaded", async () => {
    gsap.to(".module-container", {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        duration: 0.6,
        ease: "power4.out"
    });

    try {
        const res = await fetch("http://127.0.0.1:8002/api/v1/partner/brief");
        const data = await res.json();
        
        const renderBullets = (list) => `<ul class="swiss-body" style="padding-left: 16px; margin: 8px 0 0;">${list.map(a => `<li style="margin-bottom:8px;">${a}</li>`).join('')}</ul>`;

        let html = `
            <div>
                <span class="swiss-meta-label" style="margin-bottom: 8px;">1. SYMPTOM CONTEXT MATRIX</span>
                <p class="swiss-body" style="margin: 0; padding-left: 16px; border-left: 1px solid var(--accent-border);">${data.symptom_context_matrix}</p>
            </div>
            <div>
                <span class="swiss-meta-label" style="margin-bottom: 8px;">2. DOMESTIC ACTION PLAN</span>
                ${renderBullets(data.domestic_action_plan)}
            </div>
            <div>
                <span class="swiss-meta-label" style="margin-bottom: 8px;">3. LOGISTICAL DEADLINES</span>
                ${renderBullets(data.logistical_deadlines)}
            </div>
        `;
        document.getElementById("partner-brief-content").innerHTML = html;

    } catch (err) {
        console.error(err);
        document.getElementById("partner-brief-content").innerHTML = `<span class="swiss-meta-label" style="color: var(--alert-red);">FAILED TO COMPILE MATRIX (LOCAL ENGINE OFFLINE)</span>`;
    }
});
