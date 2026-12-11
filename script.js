
// SMART LAB - Dashboard Interactions

document.addEventListener("DOMContentLoaded", function () {

    // Navigation active state
    const navLinks = document.querySelectorAll(".nav-link");

    navLinks.forEach(function (link) {
        link.addEventListener("click", function () {

            navLinks.forEach(function (item) {
                item.classList.remove("active");
            });

            this.classList.add("active");
        });
    });

    // Add Material demo button
    const addButton = document.getElementById("addMaterialBtn");

    if (addButton) {
        addButton.addEventListener("click", function () {
            alert(
                "Add Material feature is coming soon!\n" +
                "This feature will be available in the next version."
            );
        });
    }

    console.log("Smart Lab Dashboard loaded successfully.");

});
