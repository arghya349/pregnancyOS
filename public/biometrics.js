document.addEventListener("DOMContentLoaded", () => {
    gsap.to(".module-container", {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        duration: 0.6,
        ease: "power4.out"
    });

    const btnBioCommit = document.getElementById("btn-bio-commit");
    const alertBox = document.getElementById("bio-alert");
    
    btnBioCommit.addEventListener("click", async () => {
        const sys = parseInt(document.getElementById("bio-sys").value);
        const dia = parseInt(document.getElementById("bio-dia").value);
        const weight = parseFloat(document.getElementById("bio-weight").value);
        const sugar = parseFloat(document.getElementById("bio-sugar").value);

        if (!sys || !dia || !weight || !sugar) {
            alert("CRITICAL: ALL VECTOR ARRAYS MUST BE POPULATED.");
            return;
        }

        btnBioCommit.innerText = "COMMITTING LOG...";

        try {
            const res = await fetch("http://127.0.0.1:8002/api/v1/biometrics/log", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    sys_bp: sys,
                    dia_bp: dia,
                    weight_lbs: weight,
                    blood_sugar: sugar
                })
            });
            const data = await res.json();
            
            btnBioCommit.innerText = "COMMIT TO LEDGER FILESYSTEM";
            
            document.getElementById("bio-sys").value = '';
            document.getElementById("bio-dia").value = '';
            document.getElementById("bio-weight").value = '';
            document.getElementById("bio-sugar").value = '';

            if (data.anomaly) {
                alertBox.style.display = "block";
                alertBox.innerText = data.alert;
                gsap.fromTo(alertBox, { opacity: 0.3 }, { opacity: 1, duration: 0.15, yoyo: true, repeat: 7 });
            } else {
                alertBox.style.display = "none";
            }
        } catch (err) {
            btnBioCommit.innerText = "COMMIT TO LEDGER FILESYSTEM";
            console.error(err);
        }
    });
});
