"use client";
import { useState } from "react";
import { ToastContainer, toast } from "react-toastify";

export default function Home() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success(data.message);
        setEmail("");
      }else {
        toast.error(data.error || "Une erreur est survenue. Veuillez réessayer.");
      }
    } catch (error) {
      console.error("Erreur de souscription Mailchimp lors de l'envoi de la requête :", error);
      toast.error("Une erreur est survenue. Veuillez réessayer.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col justify-center items-center h-screen">
      <ToastContainer
        position="top-center"
        autoClose={3000}
        hideProgressBar
        closeOnClick
        pauseOnHover
        draggable
      />

      <div className="flex items-center m-6 md:w-150 bg-base-200 rounded-3xl p-4 shadow-lg">
        <div className="flex flex-col items-center">
          <div className="h-50 w-full bg-[url('/img.jpg')] bg-cover bg-center rounded-3xl mb-6"></div>
          <div className="w-full p-10 pt-0">
            <h1 className="text-2xl md:text-4xl font-bold text-white">
              Bienvenue dans la Newsletter
            </h1>
            <p className="my-4 text-sm text-white">
              Restez informé avec notre newsletter hebdomadaire. Abonnez-vous
              pour recevoir les dernières nouvelles, des articles exclusifs et
              des mises à jour directement dans votre boîte de réception.
            </p>
            <form onSubmit={handleSubmit} className="flex items-center w-full">
              <input
                type="email"
                className="input input-bordered w-full"
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button className="btn btn-primary ml-2" disabled={isLoading}>
                {isLoading ? "En cours..." : "S'abonner"}
              </button>
            </form>
            <p className="text-xs mt-2 opacity-15">Pas de spam, promis!</p>
          </div>
        </div>
      </div>
    </div>
  );
}
