use laravel::prelude::*;

use crate::http::handlers::{basis_pengetahuan, kalender};

pub fn routes(route: &mut Router) {
    route.get("/", kalender::index);
    route.get("/pengaturan/basis-pengetahuan", basis_pengetahuan::index);

    route.fallback(async || laravel::abort(404));
}
