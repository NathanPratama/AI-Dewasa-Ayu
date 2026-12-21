use laravel::testing::prelude::*;

#[laravel::test]
async fn the_calendar_page_renders(app: Application) {
    app.get("/")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Kalender/Index");
}

#[laravel::test]
async fn the_knowledge_base_page_renders(app: Application) {
    app.get("/pengaturan/basis-pengetahuan")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Kalender/Dataset");
}
