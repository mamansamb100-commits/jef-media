/* ============================================================= */
/* PAGE ARTICLES                                                  */
/* ============================================================= */


/* ============================================================= */
/* RÉCUPÉRATION DES ÉLÉMENTS                                     */
/* ============================================================= */

function getArticleCards() {
    return document.querySelectorAll(
        ".article-list-card"
    );
}


const categoryButtons =
    document.querySelectorAll(
        ".category-filter"
    );


const articleSearch =
    document.getElementById(
        "articleSearch"
    );


const articleSearchButton =
    document.getElementById(
        "articleSearchButton"
    );


const noResults =
    document.getElementById(
        "noResults"
    );


const articlesCount =
    document.getElementById(
        "articlesCount"
    );


const paginationContainer =
    document.getElementById(
        "articlesPagination"
    );


const paginationNumbers =
    document.querySelectorAll(
        ".pagination-number"
    );


const previousPage =
    document.getElementById(
        "previousPage"
    );


const nextPage =
    document.getElementById(
        "nextPage"
    );


/* ============================================================= */
/* VARIABLES                                                      */
/* ============================================================= */

let selectedCategory = "all";

let searchTerm = "";

let currentPage = 1;

const articlesPerPage = 5;


/* ============================================================= */
/* FONCTION : FILTRER LES ARTICLES                                */
/* ============================================================= */

function filterArticles() {


    const filteredArticles = [];


    getArticleCards().forEach(
        function (article) {


            const articleCategory =
                article.dataset.category;


            const articleTitle =
                article.dataset.title
                    .toLowerCase();


            const categoryMatches =
                selectedCategory === "all" ||
                articleCategory === selectedCategory;


            const searchMatches =
                searchTerm === "" ||
                articleTitle.includes(
                    searchTerm.toLowerCase()
                );


            if (
                categoryMatches &&
                searchMatches
            ) {

                filteredArticles.push(
                    article
                );

            }


        }
    );


    return filteredArticles;

}


/* ============================================================= */
/* AFFICHAGE DES ARTICLES                                         */
/* ============================================================= */

function displayArticles() {


    const filteredArticles =
        filterArticles();


    getArticleCards().forEach(
        function (article) {

            article.classList.add(
                "article-hidden"
            );

            article.classList.remove(
                "article-visible"
            );

        }
    );


    const totalPages =
        Math.max(
            1,
            Math.ceil(
                filteredArticles.length /
                articlesPerPage
            )
        );


    if (
        currentPage >
        totalPages
    ) {

        currentPage =
            totalPages;

    }


    const startIndex =
        (
            currentPage - 1
        ) *
        articlesPerPage;


    const endIndex =
        startIndex +
        articlesPerPage;


    const currentArticles =
        filteredArticles.slice(
            startIndex,
            endIndex
        );


    currentArticles.forEach(
        function (article) {

            article.classList.remove(
                "article-hidden"
            );

            article.classList.add(
                "article-visible"
            );

        }
    );


    updateArticlesCount(
        filteredArticles.length
    );


    updatePagination(
        totalPages
    );


    if (
        filteredArticles.length === 0
    ) {

        noResults.classList.add(
            "visible"
        );

    } else {

        noResults.classList.remove(
            "visible"
        );

    }

}


/* ============================================================= */
/* COMPTEUR ARTICLES                                               */
/* ============================================================= */

function updateArticlesCount(
    count
) {

    articlesCount.textContent =
        count;

}


/* ============================================================= */
/* FILTRE PAR CATÉGORIE                                            */
/* ============================================================= */

categoryButtons.forEach(
    function (button) {


        button.addEventListener(
            "click",
            function () {


                categoryButtons.forEach(
                    function (categoryButton) {

                        categoryButton.classList.remove(
                            "active"
                        );

                    }
                );


                button.classList.add(
                    "active"
                );


                selectedCategory =
                    button.dataset.category;


                currentPage = 1;


                displayArticles();

            }
        );

    }
);


/* ============================================================= */
/* RECHERCHE                                                      */
/* ============================================================= */

function performArticleSearch() {


    searchTerm =
        articleSearch.value.trim();


    currentPage = 1;


    displayArticles();

}


if (articleSearch) {


    articleSearch.addEventListener(
        "input",
        function () {

            performArticleSearch();

        }
    );


    articleSearch.addEventListener(
        "keydown",
        function (event) {


            if (
                event.key === "Enter"
            ) {

                event.preventDefault();

                performArticleSearch();

            }

        }
    );

}


if (articleSearchButton) {


    articleSearchButton.addEventListener(
        "click",
        function () {

            performArticleSearch();

        }
    );

}


/* ============================================================= */
/* PAGINATION                                                     */
/* ============================================================= */

function updatePagination(
    totalPages
) {


    paginationNumbers.forEach(
        function (button) {


            const page =
                Number(
                    button.dataset.page
                );


            if (
                page === currentPage
            ) {

                button.classList.add(
                    "active"
                );

            } else {

                button.classList.remove(
                    "active"
                );

            }


            if (
                page > totalPages
            ) {

                button.style.display =
                    "none";

            } else {

                button.style.display =
                    "flex";

            }

        }
    );


    if (
        previousPage
    ) {

        previousPage.disabled =
            currentPage === 1;

    }


    if (
        nextPage
    ) {

        nextPage.disabled =
            currentPage >= totalPages;

    }

}


/* ============================================================= */
/* BOUTONS NUMÉROTÉS                                              */
/* ============================================================= */

paginationNumbers.forEach(
    function (button) {


        button.addEventListener(
            "click",
            function () {


                const page =
                    Number(
                        button.dataset.page
                    );


                currentPage =
                    page;


                displayArticles();


                scrollToArticles();

            }
        );

    }
);


/* ============================================================= */
/* PAGE PRÉCÉDENTE                                                */
/* ============================================================= */

if (previousPage) {


    previousPage.addEventListener(
        "click",
        function () {


            if (
                currentPage > 1
            ) {

                currentPage--;

                displayArticles();

                scrollToArticles();

            }

        }
    );

}


/* ============================================================= */
/* PAGE SUIVANTE                                                   */
/* ============================================================= */

if (nextPage) {


    nextPage.addEventListener(
        "click",
        function () {


            const filteredArticles =
                filterArticles();


            const totalPages =
                Math.ceil(
                    filteredArticles.length /
                    articlesPerPage
                );


            if (
                currentPage <
                totalPages
            ) {

                currentPage++;

                displayArticles();

                scrollToArticles();

            }

        }
    );

}


/* ============================================================= */
/* SCROLL VERS LES ARTICLES                                       */
/* ============================================================= */

function scrollToArticles() {


    const articlesSection =
        document.querySelector(
            ".articles-content-section"
        );


    if (
        articlesSection
    ) {

        const position =
            articlesSection.offsetTop -
            80;


        window.scrollTo(
            {
                top: position,
                behavior: "smooth"
            }
        );

    }

}


/* ============================================================= */
/* PARAMÈTRE SEARCH DANS L'URL                                    */
/* ============================================================= */

function loadSearchFromURL() {


    const params =
        new URLSearchParams(
            window.location.search
        );


    const search =
        params.get(
            "search"
        );


    if (
        search &&
        articleSearch
    ) {

        articleSearch.value =
            search;

        searchTerm =
            search;

    }

}


/* ============================================================= */
/* INITIALISATION                                                 */
/* ============================================================= */

loadSearchFromURL();

displayArticles();

document.addEventListener(
    "managed-content-updated",
    function () {
        currentPage = 1;
        displayArticles();
    }
);


/* ============================================================= */
/* NEWSLETTER                                                     */
/* ============================================================= */

const newsletterForm =
    document.getElementById(
        "newsletterForm"
    );


const newsletterEmail =
    document.getElementById(
        "newsletterEmail"
    );


const newsletterMessage =
    document.getElementById(
        "newsletterMessage"
    );


if (
    newsletterForm
) {


    newsletterForm.addEventListener(
        "submit",
        function (event) {


            event.preventDefault();


            const email =
                newsletterEmail.value.trim();


            if (
                email === ""
            ) {

                newsletterMessage.textContent =
                    "Veuillez entrer votre adresse email.";

                return;

            }


            newsletterMessage.textContent =
                "Merci ! Votre inscription a bien été prise en compte.";


            newsletterEmail.value =
                "";

        }
    );

}